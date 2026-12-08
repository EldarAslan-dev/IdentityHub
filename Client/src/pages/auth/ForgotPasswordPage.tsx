import { useState } from 'react'
import { Link } from 'react-router'
import { MailQuestion } from 'lucide-react'
import { authApi } from '../../features/auth/api/authApi'
import { AuthForm } from '../../features/auth/components/AuthForm'
import { PublicHeading } from '../../features/auth/components/PublicHeading'
import { forgotSchema, type ForgotFields } from '../../features/auth/schemas/forms'

export function ForgotPasswordPage() {
  const [accepted, setAccepted] = useState(false)
  return <>
    <PublicHeading icon={MailQuestion} title={accepted ? 'Sorğu qəbul edildi' : 'Parolunuzu unutmusunuz?'}
      description={accepted ? 'Uyğun hesab varsa, lokal demo operatoru sıfırlama tokenini ötürə bilər.' : 'Hesabınıza bağlı e-poçt ünvanını daxil edin.'} />
    {accepted ? <Link className="button button--primary" to="/reset-password">Parolu sıfırla</Link>
      : <AuthForm<ForgotFields> schema={forgotSchema} defaults={{ email: '' }} action="Sıfırlama sorğusu göndər"
        fields={[{ name: 'email', label: 'E-poçt', type: 'email', autoComplete: 'email', maxLength: 254 }]}
        submit={async (values) => { await authApi.forgot(values); setAccepted(true) }} />}
    <p className="public-redirect"><Link to="/login">Girişə qayıt</Link></p>
  </>
}
