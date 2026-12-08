import { connectAuthTransport } from '../../../lib/api'
import { statusOf } from '../../../lib/errors'
import { queryClient } from '../../../lib/queryClient'
import type { AccessGrant, Profile } from '../../../types/auth'
import { authApi } from '../api/authApi'
import type { ChallengeFields, LoginFields } from '../schemas/forms'

interface Snapshot {
  phase: 'loading' | 'anonymous' | 'authenticated' | 'unavailable' | 'signing-out'
  user?: Profile
  challenge: boolean
  message?: string
}

let state: Snapshot = { phase: 'loading', challenge: false }
let access: AccessGrant | undefined
let challengeToken: string | undefined
let pending: Promise<boolean> | undefined
let requestScope = new AbortController()
let generation = 0
const listeners = new Set<() => void>()

function emit(next: Snapshot) {
  state = next
  listeners.forEach((listener) => listener())
}

function reset(next: Snapshot = { phase: 'anonymous', challenge: false }) {
  generation++
  access = undefined
  challengeToken = undefined
  requestScope.abort()
  requestScope = new AbortController()
  void queryClient.cancelQueries()
  queryClient.clear()
  emit(next)
}

function accept(grant: AccessGrant) {
  if (access && grant.user.id !== access.user.id) reset()
  access = grant
  challengeToken = undefined
  emit({ phase: 'authenticated', user: grant.user, challenge: false })
}

async function refresh(initial = false) {
  if (pending) return pending
  const revision = generation
  pending = (async () => {
    try {
      const grant = await authApi.refresh()
      if (revision !== generation) return false
      if (access && access.user.id !== grant.user.id) {
        reset({ phase: 'anonymous', challenge: false, message: 'Brauzerin hesabı dəyişdi. Yenidən daxil olun.' })
        return false
      }
      accept(grant)
      return true
    } catch (error) {
      if (revision === generation) {
        if (initial && statusOf(error) !== 401) reset({ phase: 'unavailable', challenge: false })
        else reset({ phase: 'anonymous', challenge: false, message: initial ? undefined : 'Sessiya bitdi. Yenidən daxil olun.' })
      }
      return false
    }
  })()
  try {
    return await pending
  } finally {
    pending = undefined
  }
}

connectAuthTransport({
  accessToken: () => access?.accessToken, signal: () => requestScope.signal, recover: refresh,
  invalidate: () => reset({ phase: 'anonymous', challenge: false, message: 'Sessiya bitdi. Yenidən daxil olun.' }),
})

export const session = {
  snapshot: () => state,
  subscribe: (listener: () => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
  bootstrap() {
    if (state.phase === 'loading') return refresh(true)
    return Promise.resolve(state.phase === 'authenticated')
  },
  retry() {
    emit({ phase: 'loading', challenge: false })
    return refresh(true)
  },
  async login(fields: LoginFields) {
    reset()
    const revision = generation
    const result = await authApi.login(fields)
    if (revision !== generation) return undefined
    if ('mfaRequired' in result) {
      challengeToken = result.challengeToken
      emit({ phase: 'anonymous', challenge: true })
      return 'challenge'
    }
    accept(result)
    return 'authenticated'
  },
  async completeChallenge(fields: ChallengeFields) {
    if (!challengeToken) return false
    const revision = generation
    const grant = await authApi.challenge(fields, challengeToken)
    if (revision !== generation) return false
    accept(grant)
    return true
  },
  cancelChallenge() {
    if (challengeToken) reset()
  },
  updateProfile(profile: Profile) {
    if (!access || profile.id !== access.user.id) return
    access = { ...access, user: profile }
    emit({ phase: 'authenticated', user: profile, challenge: false })
  },
  async logout(message?: string) {
    reset({ phase: 'signing-out', challenge: false })
    try {
      await authApi.logout()
      reset({ phase: 'anonymous', challenge: false, message })
    } catch (error) {
      emit({ phase: 'anonymous', challenge: false, message: 'Brauzerdəki sessiya serverdə bağlanmadı. Çıxışı yenidən sınayın.' })
      throw error
    }
  },
}
