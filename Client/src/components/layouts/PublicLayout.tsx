import { ArrowUpRight, Fingerprint, ShieldCheck } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router'
import { m, useReducedMotion } from 'motion/react'
import { Brand } from '../common/Brand'
import { ShieldArt } from '../common/ShieldArt'

export function PublicLayout() {
  const location = useLocation()
  const reduceMotion = useReducedMotion()
  return <div className="public-layout">
    <header className="public-header"><Brand /><nav aria-label="İctimai menyu">
      <Link to="/login">Daxil ol</Link><Link className="button button--secondary" to="/register">Qeydiyyat <ArrowUpRight size={15} /></Link>
    </nav></header>
    <main className="public-main" id="main-content">
      <aside className="public-aside" aria-label="IdentityHub haqqında">
        <div className="hero-kicker"><span /><span>IDENTITY &amp; ACCESS</span></div>
        <ShieldArt />
        <div className="public-aside-copy"><h2>Hesabınıza nəzarət sizdədir.</h2>
          <p>Girişləri, etibarlı cihazları və hesab mühafizəsini bir yerdən idarə edin.</p>
          <div><span><ShieldCheck size={16} /> Sessiya nəzarəti</span><span><Fingerprint size={16} /> İki addımlı doğrulama</span></div>
        </div>
      </aside>
      <m.section key={location.pathname} className="public-content" initial={reduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}><Outlet /></m.section>
    </main>
    <footer className="public-footer"><span>IdentityHub</span><span>Hesab və giriş təhlükəsizliyi</span></footer>
  </div>
}
