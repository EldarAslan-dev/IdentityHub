import { useQuery } from '@tanstack/react-query'
import { adminApi } from '../api/adminApi'
import type { UserFilters } from '../types/admin'

export function useAdminUsers(userId: string | undefined, filters: UserFilters) {
  return useQuery({
    queryKey: ['admin-users', userId, filters],
    queryFn: ({ signal }) => adminApi.users(filters, signal),
    enabled: Boolean(userId),
  })
}

export function useAdminRoles(userId: string | undefined) {
  return useQuery({
    queryKey: ['admin-roles', userId],
    queryFn: ({ signal }) => adminApi.roles(signal),
    enabled: Boolean(userId),
  })
}
