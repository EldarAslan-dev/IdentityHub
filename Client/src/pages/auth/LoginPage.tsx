import { KeyRound } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { AuthForm } from '../../features/auth/components/AuthForm'
import { PublicHeading } from '../../features/auth/components/PublicHeading'
import { loginSchema, type LoginFields } from '../../features/auth/schemas/forms'
import { session } from '../../features/auth/hooks/session'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { safeReturnTo } from '../../constants/routes'
import { Button } from '../../components/ui/Button'
import { useState } from 'react'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const auth = useAuth()
  const [retrying, setRetrying] = useState(false)
  const returnTo = safeReturnTo(typeof location.state?.returnTo === 'string' ? location.state.returnTo : null)
  if (auth.user) return <Navigate to={returnTo} replace />
  return <>
    <PublicHeading icon={KeyRound} title="Hesabınıza daxil olun" description="Sessiyalarınızı və təhlükəsizlik ayarlarınızı idarə edin." />
    {auth.message && <p className="notice" role="status">{auth.message}</p>}
    {auth.message?.startsWith('Brauzerdəki') && <Button variant="secondary" busy={retrying} onClick={async () => {
      setRetrying(true)
      try { await session.logout('Sessiya bağlandı.') } catch { return } finally { setRetrying(false) }
    }}>Serverdə çıxışı təkrarla</Button>}
    <AuthForm<LoginFields> schema={loginSchema} defaults={{ email: '', password: '' }} action="Daxil ol"
      fields={[
        { name: 'email', label: 'E-poçt', type: 'email', autoComplete: 'username', maxLength: 254 },
        { name: 'password', label: 'Parol', type: 'password', autoComplete: 'current-password', maxLength: 128, sensitive: true },
      ]}
      errors={{ 401: 'Daxil olmaq mümkün olmadı. Məlumatları və e-poçt təsdiqini yoxlayın.' }}
      footer={<Link className="form-link" to="/forgot-password">Parolu unutmusunuz?</Link>}
      submit={async (values) => {
        const next = await session.login(values)
        if (next) navigate(next === 'challenge' ? '/mfa/challenge' : returnTo, { replace: true, state: { returnTo } })
      }} />
    <p className="public-redirect">Hesabınız yoxdur? <Link to="/register">Qeydiyyatdan keçin</Link></p>
  </>
}
