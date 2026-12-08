export interface AuditEntry {
  id: string
  actorId: string | null
  targetId: string | null
  action: string
  outcome: 'succeeded' | 'failed'
  createdAt: string
  correlationId: string
}

export interface AuditFilters { from?: string; to?: string; action?: string; page: number; pageSize: number }
