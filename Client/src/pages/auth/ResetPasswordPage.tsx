import { useState } from 'react'
import { Link } from 'react-router'
import { LockKeyhole } from 'lucide-react'
import { authApi } from '../../features/auth/api/authApi'
import { AuthForm } from '../../features/auth/components/AuthForm'
import { PublicHeading } from '../../features/auth/components/PublicHeading'
import { session } from '../../features/auth/hooks/session'
import { resetSchema, type ResetFields } from '../../features/auth/schemas/forms'

export function ResetPasswordPage() {
  const [done, setDone] = useState(false)
  return <>
    <PublicHeading icon={LockKeyhole} title={done ? 'Parol yeniləndi' : 'Yeni parol təyin edin'}
      description={done ? 'Əvvəlki sessiyalar bağlandı. Yeni parolunuzla daxil olun.' : 'İstifadəçi ID-si, sıfırlama tokeni və yeni parolu daxil edin.'} />
    {done ? <Link className="button button--primary" to="/login">Daxil ol</Link>
      : <AuthForm<ResetFields> schema={resetSchema} defaults={{ userId: '', token: '', newPassword: '' }} action="Parolu yenilə"
        fields={[
          { name: 'userId', label: 'İstifadəçi ID-si', autoComplete: 'off' },
          { name: 'token', label: 'Sıfırlama tokeni', type: 'password', autoComplete: 'off', maxLength: 4096, sensitive: true },
          { name: 'newPassword', label: 'Yeni parol', type: 'password', autoComplete: 'new-password', maxLength: 128, hint: '12–128 simvol.', sensitive: true },
        ]}
        errors={{ 400: 'Token etibarsızdır, müddəti bitib və ya parol qəbul edilmədi. Lazım gələrsə yeni sorğu başladın.' }}
        footer={<Link to="/forgot-password">Yeni sıfırlama sorğusu</Link>}
        submit={async (values) => {
          await authApi.reset(values)
          if (session.snapshot().user) await session.logout().catch(() => undefined)
          setDone(true)
        }} />}
  </>
}
