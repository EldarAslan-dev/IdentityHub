import { Navigate, Outlet, useLocation } from 'react-router'
import { LoadingState } from '../../components/ui/LoadingState'
import { ErrorState } from '../../components/ui/ErrorState'
import { session } from '../../features/auth/hooks/session'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { safeReturnTo } from '../../constants/routes'

export function ProtectedRoute() {
  const auth = useAuth()
  const location = useLocation()
  if (auth.phase === 'loading' || auth.phase === 'signing-out') {
    return <main className="gate-state"><LoadingState label={auth.phase === 'loading' ? 'Sessiya yoxlanılır…' : 'Sessiya bağlanır…'} /></main>
  }
  if (auth.phase === 'unavailable') {
    return <main className="gate-state"><ErrorState message="Sessiyanı yoxlamaq olmadı. Bağlantını yoxlayın."
      retry={() => { void session.retry() }} /></main>
  }
  if (!auth.user) return <Navigate to="/login" replace state={{ returnTo: safeReturnTo(location.pathname + location.search) }} />
  return <Outlet />
}
