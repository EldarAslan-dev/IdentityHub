import { ArrowRight, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { PublicHeading } from '../../features/auth/components/PublicHeading'

export function HomePage() {
  const auth = useAuth()
  return <>
    <PublicHeading icon={ShieldCheck} title="Hesabınızın təhlükəsizlik mərkəzi" description="Hansı cihazlarda daxil olduğunuzu görün, sessiyaları ləğv edin və hesabınızı ikinci doğrulama addımı ilə qoruyun." />
    <div className="home-actions">
      <Link className="button button--primary" to={auth.user ? '/account/security' : '/login'}>{auth.user ? 'Paneli aç' : 'Daxil ol'}<ArrowRight size={17} /></Link>
      {!auth.user && <Link className="button button--secondary" to="/register">Hesab yarat</Link>}
    </div>
  </>
}
