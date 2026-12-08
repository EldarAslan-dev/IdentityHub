import { createBrowserRouter } from 'react-router'
import { AppLayout } from '../../components/layouts/AppLayout'
import { PublicLayout } from '../../components/layouts/PublicLayout'
import { RouteMessage } from '../../components/common/RouteMessage'
import { HomePage } from '../../pages/auth/HomePage'
import { LoadingState } from '../../components/ui/LoadingState'
import { ErrorState } from '../../components/ui/ErrorState'
import { ProtectedRoute } from './ProtectedRoute'
import { RoleRoute } from './RoleRoute'

const routeError = <main className="gate-state"><ErrorState message="Səhifəni açmaq olmadı."
  retry={() => window.location.reload()} /></main>

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    errorElement: routeError,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'login', hydrateFallbackElement: <LoadingState />,
        lazy: async () => ({ Component: (await import('../../pages/auth/LoginPage')).LoginPage }) },
      { path: 'register', hydrateFallbackElement: <LoadingState />,
        lazy: async () => ({ Component: (await import('../../pages/auth/RegisterPage')).RegisterPage }) },
      { path: 'verify-email', hydrateFallbackElement: <LoadingState />,
        lazy: async () => ({ Component: (await import('../../pages/auth/VerifyEmailPage')).VerifyEmailPage }) },
      { path: 'forgot-password', hydrateFallbackElement: <LoadingState />,
        lazy: async () => ({ Component: (await import('../../pages/auth/ForgotPasswordPage')).ForgotPasswordPage }) },
      { path: 'reset-password', hydrateFallbackElement: <LoadingState />,
        lazy: async () => ({ Component: (await import('../../pages/auth/ResetPasswordPage')).ResetPasswordPage }) },
      { path: 'mfa/challenge', hydrateFallbackElement: <LoadingState />,
        lazy: async () => ({ Component: (await import('../../pages/auth/MfaChallengePage')).MfaChallengePage }) },
      { path: '*', element: <RouteMessage title="Səhifə tapılmadı" home="/">Ünvanı yoxlayın və ya ana səhifəyə qayıdın.</RouteMessage> },
    ],
  },
  {
    element: <ProtectedRoute />,
    errorElement: routeError,
    children: [{
      element: <AppLayout />,
      children: [
        { element: <RoleRoute />, children: [{
          path: 'account/security', hydrateFallbackElement: <LoadingState />,
          lazy: async () => ({ Component: (await import('../../pages/account/SecurityPage')).SecurityPage }),
        }] },
        { element: <RoleRoute permission="users.read" />, children: [{
          path: 'admin/users', hydrateFallbackElement: <LoadingState />,
          lazy: async () => ({ Component: (await import('../../pages/admin/AdminUsersPage')).AdminUsersPage }),
        }] },
        { element: <RoleRoute permission="roles.manage" />, children: [{
          path: 'admin/roles', hydrateFallbackElement: <LoadingState />,
          lazy: async () => ({ Component: (await import('../../pages/admin/AdminRolesPage')).AdminRolesPage }),
        }] },
        { element: <RoleRoute permission="audit.read" />, children: [{
          path: 'admin/audit', hydrateFallbackElement: <LoadingState />,
          lazy: async () => ({ Component: (await import('../../pages/admin/AuditPage')).AuditPage }),
        }] },
      ],
    }],
  },
])
