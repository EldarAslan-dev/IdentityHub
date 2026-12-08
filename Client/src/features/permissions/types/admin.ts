import type { Permission, Role } from '../../../types/auth'

export interface AdminUser {
  id: string
  email: string
  fullName: string
  isActive: boolean
  emailConfirmed: boolean
  createdAt: string
  roles: Role[]
  version: string
}

export interface AdminRole {
  id: string
  name: Role
  permissionCodes: Permission[]
  version: string
}

export interface UserFilters { search: string; page: number; pageSize: number }
