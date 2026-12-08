import { api } from '../../../lib/api'
import type { Page } from '../../../types/api'
import type { AuditEntry, AuditFilters } from '../types/audit'

export async function listAudit(filters: AuditFilters, signal: AbortSignal) {
  return (await api.get<Page<AuditEntry>>('/admin/audit', { params: filters, signal })).data
}
