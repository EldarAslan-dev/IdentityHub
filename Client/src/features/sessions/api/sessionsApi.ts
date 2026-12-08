import { api } from '../../../lib/api'
import type { Session } from '../types/session'

export const sessionsApi = {
  list: async (signal: AbortSignal) => (await api.get<Session[]>('/sessions', { signal })).data,
  revoke: (id: string) => api.delete<void>(`/sessions/${encodeURIComponent(id)}`),
}
