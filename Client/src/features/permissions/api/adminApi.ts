import { api } from '../../../lib/api'
import type { Page } from '../../../types/api'
import type { Permission, Role } from '../../../types/auth'
import type { AdminRole, AdminUser, UserFilters } from '../types/admin'

export const adminApi = {
  users: async (filters: UserFilters, signal: AbortSignal) =>
    (await api.get<Page<AdminUser>>('/admin/users', { params: filters, signal })).data,
  setUserRoles: async (id: string, roles: Role[], version: string) =>
    (await api.put<AdminUser>(`/admin/users/${encodeURIComponent(id)}/roles`, { roles, version })).data,
  roles: async (signal: AbortSignal) => (await api.get<AdminRole[]>('/admin/roles', { signal })).data,
  permissions: async (id: string, signal?: AbortSignal) =>
    (await api.get<AdminRole>(`/admin/roles/${encodeURIComponent(id)}/permissions`, { signal })).data,
  setPermissions: async (id: string, permissionCodes: Permission[], version: string) =>
    (await api.put<AdminRole>(`/admin/roles/${encodeURIComponent(id)}/permissions`, { permissionCodes, version })).data,
}
