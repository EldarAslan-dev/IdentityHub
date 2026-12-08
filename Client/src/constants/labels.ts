import type { Permission, Role } from '../types/auth'

export const roleLabels: Record<Role, string> = { Member: 'Üzv', Admin: 'Administrator' }
export const permissions = ['users.read', 'users.manage', 'roles.manage', 'audit.read'] as const
export const permissionLabels: Record<Permission, [string, string]> = {
  'users.read': ['İstifadəçiləri görmək', 'Hesab siyahısına və statuslarına baxmaq'],
  'users.manage': ['İstifadəçiləri idarə etmək', 'Hesabların rol təyinatını dəyişmək'],
  'roles.manage': ['Rolları idarə etmək', 'İcazə matrisinə baxmaq və onu dəyişmək'],
  'audit.read': ['Audit jurnalını oxumaq', 'Təhlükəsizlik hadisələrinə baxmaq'],
}
