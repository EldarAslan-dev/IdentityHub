import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, ChevronRight, ClipboardList, Fingerprint, LayoutGrid, LogOut, Menu, ShieldCheck, Users } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { m, useReducedMotion } from 'motion/react'
import { Brand } from '../common/Brand'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { Dialog } from '../ui/Dialog'
import { authApi } from '../../features/auth/api/authApi'
import { session } from '../../features/auth/hooks/session'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { initials } from '../../lib/format'
import type { Permission, Profile } from '../../types/auth'

const navigation = [
  { path: '/account/security', text: 'Təhlükəsizlik mərkəzi', short: 'Təhlükəsizlik', icon: ShieldCheck },
  { path: '/admin/users', text: 'İstifadəçilər', short: 'İstifadəçilər', icon: Users, permission: 'users.read' },
  { path: '/admin/roles', text: 'Rollar və icazələr', short: 'Rollar və icazələr', icon: Fingerprint, permission: 'roles.manage' },
  { path: '/admin/audit', text: 'Audit jurnalı', short: 'Audit jurnalı', icon: ClipboardList, permission: 'audit.read' },
] satisfies { path: string; text: string; short: string; icon: typeof ShieldCheck; permission?: Permission }[]

function SidebarNav({ user, close }: { user: Profile; close?: () => void }) {
  const allowed = navigation.filter((item) => !item.permission ||
    (user.roles.includes('Admin') && user.permissions.includes(item.permission)))
  return <nav className="sidebar-nav" aria-label="İdarəetmə menyusu">
    <p className="nav-caption">HESAB</p>
    {allowed.map(({ path, text, icon: Icon, permission }, index) => <div key={path}>
      {permission && index === 1 && <p className="nav-caption nav-caption--section">İDARƏETMƏ</p>}
      <NavLink className={({ isActive }) => isActive ? 'nav-link nav-link--active' : 'nav-link'} to={path} onClick={close}>
        <Icon size={18} aria-hidden="true" /><span>{text}</span><ChevronRight size={15} className="nav-chevron" aria-hidden="true" />
      </NavLink>
    </div>)}
  </nav>
}

export function AppLayout() {
  const { user } = useAuth()
  const location = useLocation()
  const reduceMotion = useReducedMotion()
  const [drawer, setDrawer] = useState(false)
  const [logout, setLogout] = useState(false)
  const profile = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: ({ signal }) => authApi.me(signal),
    enabled: Boolean(user),
  })
  useEffect(() => { if (profile.data) session.updateProfile(profile.data) }, [profile.data])
  if (!user) return null
  const current = navigation.find((item) => item.path === location.pathname)
  const roleLabel = user.roles.includes('Admin') ? 'Administrator' : 'Üzv'
  function beginLogout() { setDrawer(false); setLogout(true) }

  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Əsas məzmuna keç</a>
    <aside className="sidebar">
      <div className="sidebar-brand"><Brand to="/account/security" /></div>
      <SidebarNav user={user} />
      <div className="sidebar-footer">
        <Link className="sidebar-home" to="/"><LayoutGrid size={17} aria-hidden="true" />Ana səhifə<ArrowUpRight size={14} aria-hidden="true" /></Link>
        <div className="sidebar-user">
          <span className="avatar avatar--dark">{initials(user.fullName)}</span>
          <span><strong>{user.fullName}</strong><small>{roleLabel}</small></span>
          <button type="button" className="icon-button" aria-label="Hesabdan çıx" onClick={beginLogout}><LogOut size={17} /></button>
        </div>
      </div>
    </aside>
    <div className="app-main">
      <header className="topbar">
        <div>
          <button type="button" className="icon-button mobile-toggle" onClick={() => setDrawer(true)} aria-label="Menyunu aç"><Menu size={22} /></button>
          <div className="breadcrumbs"><span>İdarəetmə paneli</span><ChevronRight size={15} aria-hidden="true" /><strong>{current?.short ?? 'IdentityHub'}</strong></div>
        </div>
        <div className="topbar-profile">
          <span className="role-pill"><span />{roleLabel}</span><span className="avatar" aria-hidden="true">{initials(user.fullName)}</span>
        </div>
      </header>
      <main id="main-content" className="app-content" tabIndex={-1}>
        <m.div key={location.pathname} initial={reduceMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}><Outlet /></m.div>
      </main>
      <footer className="app-footer"><span>IdentityHub</span><span>Tarixlər Bakı vaxtı ilə göstərilir</span></footer>
    </div>
    {drawer && <Dialog title="Menyu" onClose={() => setDrawer(false)}>
      <div className="mobile-nav"><SidebarNav user={user} close={() => setDrawer(false)} /></div>
      <button type="button" className="button button--secondary" onClick={beginLogout}><LogOut size={17} />Hesabdan çıx</button>
    </Dialog>}
    {logout && <ConfirmDialog title="Hesabdan çıxırsınız?" description="Bu brauzerdəki sessiya bağlanacaq."
      label="Çıxış et" onClose={() => setLogout(false)} onConfirm={() => {
        setLogout(false)
        void session.logout('Sessiya bağlandı.').catch(() => undefined)
      }} />}
  </div>
}
