import axios, { AxiosHeaders } from 'axios'
import { statusOf } from './errors'

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api'
if (baseURL !== '/api') throw new Error('IdentityHub requires a same-origin /api base.')

const options = { baseURL, timeout: 10_000, withCredentials: true, allowAbsoluteUrls: false }
export const publicApi = axios.create(options)
export const api = axios.create(options)

interface AuthTransport {
  accessToken: () => string | undefined
  signal: () => AbortSignal
  recover: () => Promise<boolean>
  invalidate: () => void
}

export function connectAuthTransport(transport: AuthTransport) {
  const attempts = new WeakSet<AbortSignal>()

  api.interceptors.request.use((config) => {
    const token = transport.accessToken()
    const identitySignal = transport.signal()
    const requestSignal = config.signal
    const merged = requestSignal instanceof AbortSignal
      ? AbortSignal.any([requestSignal, identitySignal]) : identitySignal
    config.signal = merged
    if (requestSignal instanceof AbortSignal && attempts.has(requestSignal)) attempts.add(merged)
    if (token) config.headers.setAuthorization(`Bearer ${token}`)
    return config
  })

  api.interceptors.response.use(undefined, async (error: unknown) => {
    if (!axios.isAxiosError(error) || statusOf(error) !== 401 || !error.config) throw error
    const config = error.config
    if (config.method !== 'get' && !error.response?.headers['www-authenticate']) throw error
    const signal = config.signal
    if (!(signal instanceof AbortSignal) || signal.aborted || !transport.accessToken()) throw error

    const sent = AxiosHeaders.from(config.headers).get('Authorization')
    if (attempts.has(signal)) {
      if (sent === `Bearer ${transport.accessToken()}`) transport.invalidate()
      throw error
    }
    const recovered = sent !== `Bearer ${transport.accessToken()}` || await transport.recover()
    if (!recovered || signal.aborted || config.method !== 'get') throw error
    attempts.add(signal)
    return api.request(config)
  })
}
