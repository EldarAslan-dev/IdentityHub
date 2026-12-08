import { useState } from 'react'
import { Fingerprint, Laptop, MailCheck, RefreshCw, ShieldCheck, ShieldPlus } from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { ShieldArt } from '../../components/common/ShieldArt'
import { ConfirmDialog } from '../../components/common/ConfirmDialog'
import { Button } from '../../components/ui/Button'
import { ErrorState } from '../../components/ui/ErrorState'
import { EmptyState } from '../../components/ui/EmptyState'
import { LoadingState } from '../../components/ui/LoadingState'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { MfaDialog } from '../../features/auth/components/MfaDialog'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { session } from '../../features/auth/hooks/session'
import { sessionsApi } from '../../features/sessions/api/sessionsApi'
import { SessionCard } from '../../features/sessions/components/SessionCard'
import { useSessions } from '../../features/sessions/hooks/useSessions'
import type { Session } from '../../features/sessions/types/session'
import { errorMessage } from '../../lib/errors'

export function SecurityPage() {
  const { user } = useAuth()
  const sessions = useSessions(user?.id)
  const [mfaOpen, setMfaOpen] = useState(false)
  const [selected, setSelected] = useState<Session | undefined>()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | undefined>()
  const [notice, setNotice] = useState<string | undefined>()
  if (!user) return null

  function signOut(message: string) {
    void session.logout(message).catch(() => undefined)
  }

  async function revoke(target: Session) {
    setFailure(undefined)
    setBusy(true)
    try {
      await sessionsApi.revoke(target.id)
      setSelected(undefined)
      if (target.isCurrent) signOut('Cari sessiya ləğv edildi.')
      else {
        setNotice('Sessiya ləğv edildi.')
        await sessions.refetch()
      }
    } catch (error) { setFailure(errorMessage(error)) } finally { setBusy(false) }
  }

  return <div className="page-stack">
    <PageHeader eyebrow="HESAB / TƏHLÜKƏSİZLİK" title="Təhlükəsizlik mərkəzi"
      description="Hesab mühafizənizi, aktiv sessiyaları və giriş üsullarını idarə edin." />
    <section className="security-hero" aria-labelledby="security-hero-title">
      <div className="hero-content">
        <div className="hero-kicker"><span /><span>HESAB MÜHAFİZƏSİ</span></div>
        <h2 id="security-hero-title">{user.mfaEnabled ? 'Əlavə mühafizə aktivdir.' : 'Hesabınıza əlavə mühafizə verin.'}</h2>
        <p>{user.mfaEnabled ? 'Girişləriniz təkrar doğrulama addımı ilə qorunur. Ayarları lazım olduqda dəyişə bilərsiniz.'
          : 'Authenticator tətbiqi ilə girişləriniz üçün ikinci doğrulama addımı əlavə edin.'}</p>
        <Button className="button--hero" variant="secondary" onClick={() => setMfaOpen(true)}>
          {user.mfaEnabled ? <Fingerprint size={17} /> : <ShieldPlus size={17} />}{user.mfaEnabled ? 'MFA-nı idarə et' : 'MFA quraşdır'}
        </Button>
      </div>
      <ShieldArt />
    </section>
    <section className="metrics-grid" aria-label="Hesabın təhlükəsizlik vəziyyəti">
      <article className="metric-card"><span className="feature-icon feature-icon--green"><MailCheck size={20} /></span>
        <div><h3>E-poçt ünvanı</h3><StatusBadge tone="success">Doğrulanıb</StatusBadge><p title={user.email}>{user.email}</p></div>
      </article>
      <article className="metric-card"><span className="feature-icon"><ShieldCheck size={20} /></span>
        <div><h3>İki addımlı doğrulama</h3><StatusBadge tone={user.mfaEnabled ? 'success' : 'warning'}>
          {user.mfaEnabled ? 'Aktivdir' : 'Aktiv deyil'}</StatusBadge><p>Giriş üçün əlavə yoxlama</p></div>
      </article>
      <article className="metric-card"><span className="feature-icon feature-icon--indigo"><Laptop size={20} /></span>
        <div><h3>Aktiv sessiyalar</h3><strong className="metric-count">{sessions.data?.length ?? '—'}</strong>
          <p>{sessions.data?.length === 100 ? 'Son sessiyalardan 100-ü göstərilir' : 'Hesabınıza açıq girişlər'}</p></div>
      </article>
    </section>
    <section className="panel sessions-panel" aria-labelledby="sessions-heading">
      <header className="panel-header"><div><p className="eyebrow">CİHAZLAR VƏ GİRİŞLƏR</p><h2 id="sessions-heading">Aktiv sessiyalar</h2>
        <p>Tanımadığınız sessiyanı ləğv edin. Vaxtlar Bakı vaxtı ilə göstərilir.</p></div>
        <Button variant="secondary" onClick={() => { void sessions.refetch() }} busy={sessions.isFetching && !sessions.isPending}>
          <RefreshCw size={16} aria-hidden="true" />Yenilə
        </Button>
      </header>
      {notice && <p className="notice" role="status">{notice}</p>}
      {sessions.isPending ? <LoadingState /> : sessions.isError
        ? <ErrorState message={errorMessage(sessions.error)} retry={() => { void sessions.refetch() }} />
        : sessions.data.length ? <ul className="session-list">{sessions.data.map((item) =>
          <SessionCard key={item.id} item={item} onRevoke={() => { setFailure(undefined); setSelected(item) }} />)}</ul>
          : <EmptyState title="Aktiv sessiya yoxdur"><p>Yeni girişlər bu siyahıda görünəcək.</p></EmptyState>}
    </section>
    {selected && <ConfirmDialog title="Sessiyanı ləğv edirsiniz?"
      description={selected.isCurrent ? 'Bu brauzerdən çıxacaqsınız və yenidən daxil olmalısınız.' : 'Seçilmiş cihaz sessiyasını davam etdirə bilməyəcək.'}
      label="Sessiyanı ləğv et" danger busy={busy} error={failure} onClose={() => setSelected(undefined)}
      onConfirm={() => { void revoke(selected) }} />}
    {mfaOpen && <MfaDialog enabled={user.mfaEnabled} onClose={() => setMfaOpen(false)}
      onChanged={() => { setMfaOpen(false); signOut('MFA ayarı dəyişdi. Yenidən daxil olun.') }} />}
  </div>
}
