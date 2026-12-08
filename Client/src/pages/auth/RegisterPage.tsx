import { useState } from 'react'
import { Link } from 'react-router'
import { MailCheck, UserRoundPlus } from 'lucide-react'
import { authApi } from '../../features/auth/api/authApi'
import { AuthForm } from '../../features/auth/components/AuthForm'
import { PublicHeading } from '../../features/auth/components/PublicHeading'
import { registerSchema, type RegisterFields } from '../../features/auth/schemas/forms'

export function RegisterPage() {
  const [registered, setRegistered] = useState(false)
  if (registered) return <>
    <PublicHeading icon={MailCheck} title="Qeydiyyat tamamlandı" description="Daxil olmaq üçün əvvəlcə e-poçt ünvanınızı doğrulayın. Lokal demo üçün istifadəçi ID-si və təsdiq tokenini səlahiyyətli operatordan alın." />
    <Link className="button button--primary" to="/verify-email">E-poçtu doğrula</Link>
  </>
  return <>
    <PublicHeading icon={UserRoundPlus} title="Yeni hesab yaradın" description="Üzv hesabınızı yaradın və e-poçt ünvanınızı təsdiqləyin." />
    <AuthForm<RegisterFields> schema={registerSchema} defaults={{ fullName: '', email: '', password: '' }} action="Hesab yarat"
      fields={[
        { name: 'fullName', label: 'Ad və soyad', autoComplete: 'name', maxLength: 100 },
        { name: 'email', label: 'E-poçt', type: 'email', autoComplete: 'email', maxLength: 254 },
        { name: 'password', label: 'Parol', type: 'password', autoComplete: 'new-password', maxLength: 128, hint: '12–128 simvol.', sensitive: true },
      ]}
      errors={{ 409: 'Bu e-poçtla hesab artıq mövcuddur.' }}
      submit={async (values) => { await authApi.register(values); setRegistered(true) }} />
    <p className="public-redirect">Artıq hesabınız var? <Link to="/login">Daxil olun</Link></p>
  </>
}
