import { useState } from 'react'
import { Link } from 'react-router'
import { MailCheck } from 'lucide-react'
import { authApi } from '../../features/auth/api/authApi'
import { AuthForm } from '../../features/auth/components/AuthForm'
import { PublicHeading } from '../../features/auth/components/PublicHeading'
import { verifySchema, type VerifyFields } from '../../features/auth/schemas/forms'

export function VerifyEmailPage() {
  const [verified, setVerified] = useState(false)
  return <>
    <PublicHeading icon={MailCheck} title={verified ? 'E-poçt doğrulandı' : 'E-poçt ünvanınızı doğrulayın'}
      description={verified ? 'Hesabınıza daxil ola bilərsiniz.' : 'Səlahiyyətli lokal operatordan aldığınız istifadəçi ID-sini və təsdiq tokenini daxil edin.'} />
    {verified ? <Link className="button button--primary" to="/login">Daxil ol</Link>
      : <AuthForm<VerifyFields> schema={verifySchema} defaults={{ userId: '', token: '' }} action="E-poçtu doğrula"
        fields={[
          { name: 'userId', label: 'İstifadəçi ID-si', autoComplete: 'off' },
          { name: 'token', label: 'Təsdiq tokeni', type: 'password', autoComplete: 'off', maxLength: 4096, sensitive: true },
        ]}
        errors={{ 400: 'Token etibarsızdır və ya müddəti bitib. Bu versiyada təsdiq tokenini yenidən göndərmək mümkün deyil.' }}
        submit={async (values) => { await authApi.verify(values); setVerified(true) }} />}
  </>
}
