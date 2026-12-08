import { useQuery } from '@tanstack/react-query'
import { listAudit } from '../api/auditApi'
import type { AuditFilters } from '../types/audit'

export function useAudit(userId: string | undefined, filters: AuditFilters, valid: boolean) {
  return useQuery({
    queryKey: ['audit', userId, filters],
    queryFn: ({ signal }) => listAudit(filters, signal),
    enabled: Boolean(userId) && valid,
  })
}
