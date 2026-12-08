import { useQuery } from '@tanstack/react-query'
import { sessionsApi } from '../api/sessionsApi'

export function useSessions(userId: string | undefined) {
  return useQuery({ queryKey: ['sessions', userId], queryFn: ({ signal }) => sessionsApi.list(signal), enabled: Boolean(userId) })
}
