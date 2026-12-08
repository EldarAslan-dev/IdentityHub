import { Outlet } from 'react-router'
import { RouteMessage } from '../../components/common/RouteMessage'
import { useAuth } from '../../features/auth/hooks/useAuth'
import type { Permission } from '../../types/auth'

export function RoleRoute({ permission }: { permission?: Permission }) {
  const { user } = useAuth()
  const allowed = user && (permission
    ? user.roles.includes('Admin') && user.permissions.includes(permission)
    : user.roles.some((role) => role === 'Admin' || role === 'Member'))
  return allowed ? <Outlet /> : <RouteMessage title="Giriş məhduddur">Bu bölməyə baxmaq üçün hesabınızın icazəsi yoxdur.</RouteMessage>
}
