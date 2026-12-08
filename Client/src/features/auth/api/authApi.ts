import { api, publicApi } from '../../../lib/api'
import type { AccessGrant, ChallengeGrant, Profile } from '../../../types/auth'
import type {
  ChallengeFields, ConfirmFields, DisableFields, ForgotFields, LoginFields,
  RegisterFields, ResetFields, SetupFields, VerifyFields,
} from '../schemas/forms'

const lockName = 'identityhub-cookie-auth'
let csrf: string | undefined

function cookieLock<T>(callback: () => Promise<T>): Promise<T> {
  return typeof navigator !== 'undefined' && navigator.locks
    ? navigator.locks.request(lockName, callback)
    : callback()
}

async function protectedCookiePost<T>(path: string, data?: unknown) {
  return cookieLock(async () => {
    if (!csrf) csrf = (await publicApi.get<{ requestToken: string }>('/auth/csrf')).data.requestToken
    try {
      return (await publicApi.post<T>(path, data, { headers: { 'X-CSRF-TOKEN': csrf } })).data
    } catch (error) {
      csrf = undefined
      throw error
    }
  })
}

export const authApi = {
  login: (fields: LoginFields) => protectedCookiePost<AccessGrant | ChallengeGrant>('/auth/login', fields),
  challenge: (fields: ChallengeFields, challengeToken: string) =>
    protectedCookiePost<AccessGrant>('/auth/mfa/challenge', { ...fields, challengeToken }),
  refresh: () => protectedCookiePost<AccessGrant>('/auth/refresh', {}),
  logout: () => protectedCookiePost<void>('/auth/logout'),
  register: async (fields: RegisterFields) => (await publicApi.post<{ id: string; email: string; verificationRequired: boolean }>('/auth/register', fields)).data,
  verify: (fields: VerifyFields) => publicApi.post<void>('/auth/verify-email', fields),
  forgot: (fields: ForgotFields) => publicApi.post<void>('/auth/forgot-password', fields),
  reset: (fields: ResetFields) => publicApi.post<void>('/auth/reset-password', fields),
  me: async (signal?: AbortSignal) => (await api.get<Profile>('/me', { signal })).data,
  setup: async (fields: SetupFields, signal: AbortSignal) =>
    (await api.post<{ secret: string; otpauthUri: string }>('/auth/mfa/setup', fields, { signal })).data,
  confirm: async (fields: ConfirmFields, signal: AbortSignal) =>
    (await api.post<{ recoveryCodes: string[] }>('/auth/mfa/confirm', fields, { signal })).data,
  disable: (fields: DisableFields, signal: AbortSignal) => api.post<void>('/auth/mfa/disable', fields, { signal }),
}
