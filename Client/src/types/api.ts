export interface Page<T> {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
}

export interface ProblemDetails {
  status?: number
  code?: string
  traceId?: string
  detail?: string
  errors?: Record<string, string[]>
}
