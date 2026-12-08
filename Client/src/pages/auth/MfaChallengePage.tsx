import { useState } from 'react'
import { Fingerprint } from 'lucide-react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Button } from '../../components/ui/Button'
import { AuthForm } from '../../features/auth/components/AuthForm'
import { PublicHeading } from '../../features/auth/components/PublicHeading'
import { challengeSchema, type ChallengeFields } from '../../features/auth/schemas/forms'
import { session } from '../../features/auth/hooks/session'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { safeReturnTo } from '../../constants/routes'

export function MfaChallengePage() {
  const [recovery, setRecovery] = useState(false)
  const snapshot = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const returnTo = safeReturnTo(typeof location.state?.returnTo === 'string' ? location.state.returnTo : null)
  if (snapshot.user) return <Navigate to={returnTo} replace />
  if (!snapshot.challenge) return <Navigate to="/login" replace />
  return <>
    <PublicHeading icon={Fingerprint} title="Girişi doğrulayın"
      description={recovery ? 'Saxladığınız birdəfəlik bərpa kodlarından birini daxil edin.' : 'Authenticator tətbiqinizdəki cari altı rəqəmli kodu daxil edin.'} />
    <AuthForm<ChallengeFields> key={String(recovery)} schema={challengeSchema} defaults={{ code: '', isRecoveryCode: recovery }}
      action="Girişi təsdiqlə" fields={[{ name: 'code', label: recovery ? 'Bərpa kodu' : 'Doğrulama kodu',
        autoComplete: 'one-time-code', inputMode: recovery ? 'text' : 'numeric', maxLength: recovery ? 32 : 6, sensitive: true }]}
      errors={{ 401: 'Kod yanlışdır və ya giriş sorğusunun müddəti bitib. Lazım gələrsə yenidən daxil olun.' }}
      submit={async (values) => { if (await session.completeChallenge(values)) navigate(returnTo, { replace: true }) }} />
    <div className="public-redirect action-row">
      <Button variant="ghost" onClick={() => setRecovery(!recovery)}>{recovery ? 'Authenticator kodu istifadə et' : 'Bərpa kodu istifadə et'}</Button>
      <Button variant="ghost" onClick={() => { session.cancelChallenge(); navigate('/login', { replace: true }) }}>Girişə qayıt</Button>
    </div>
  </>
}
