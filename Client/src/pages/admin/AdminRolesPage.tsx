import { useState } from 'react'
import { Fingerprint, LockKeyhole, Save, ShieldCheck } from 'lucide-react'
import { ConfirmDialog } from '../../components/common/ConfirmDialog'
import { PageHeader } from '../../components/common/PageHeader'
import { RouteMessage } from '../../components/common/RouteMessage'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { LoadingState } from '../../components/ui/LoadingState'
import { roleLabels } from '../../constants/labels'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { adminApi } from '../../features/permissions/api/adminApi'
import { PermissionMatrix } from '../../features/permissions/components/PermissionMatrix'
import { useAdminRoles } from '../../features/permissions/hooks/useAdmin'
import type { AdminRole } from '../../features/permissions/types/admin'
import { errorMessage, statusOf } from '../../lib/errors'
import { queryClient } from '../../lib/queryClient'
import type { Permission } from '../../types/auth'

interface Draft { baseline: AdminRole; selected: Set<Permission> }

export function AdminRolesPage() {
  const { user } = useAuth()
  const query = useAdminRoles(user?.id)
  const roles = [...(query.data ?? [])].sort((left, right) => left.name.localeCompare(right.name))
  const [draft, setDraft] = useState<Draft | undefined>()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | undefined>()
  const [notice, setNotice] = useState<string | undefined>()
  const active = draft?.baseline ?? roles[0]
  const selection = draft?.selected ?? new Set(active?.permissionCodes)
  const dirty = active && (selection.size !== active.permissionCodes.length || active.permissionCodes.some((code) => !selection.has(code)))

  async function save(candidate: AdminRole) {
    setError(undefined)
    setBusy(true)
    try {
      const updated = await adminApi.setPermissions(candidate.id, [...selection], candidate.version)
      setDraft({ baseline: updated, selected: new Set(updated.permissionCodes) })
      setConfirm(false)
      setNotice('İcazə dəyişiklikləri saxlanıldı.')
      await queryClient.invalidateQueries({ queryKey: ['admin-roles', user?.id] })
      await queryClient.invalidateQueries({ queryKey: ['profile', user?.id] })
    } catch (failure) {
      if (statusOf(failure) === 409) {
        const latest = await adminApi.permissions(candidate.id).catch(() => undefined)
        await query.refetch()
        if (latest) setDraft({ baseline: latest, selected: new Set(latest.permissionCodes) })
        else setDraft(undefined)
        setConfirm(false)
        setError('Cari icazələr yeniləndi. Dəyişikliyi yoxlayıb yenidən seçin. Məcburi administrator icazələri silinə bilməz.')
      } else setError(errorMessage(failure))
    } finally { setBusy(false) }
  }

  if (statusOf(query.error) === 403) return <RouteMessage title="Giriş məhduddur">İcazə matrisini idarə etmək üçün səlahiyyətiniz yoxdur.</RouteMessage>
  return <div className="page-stack">
    <PageHeader eyebrow="İDARƏETMƏ / İCAZƏLƏR" title="Rollar və icazələr"
      description="Üzv və administrator rollarına verilən icazələri müqayisə və idarə edin." />
    <section className="panel">
      <header className="panel-header"><div><p className="eyebrow">GİRİŞ NƏZARƏTİ</p><h2>İcazə matrisi</h2>
        <p>Düzəliş etmək istədiyiniz rolu seçin.</p></div><span className="feature-icon"><Fingerprint size={21} /></span></header>
      {notice && <p className="notice" role="status"><ShieldCheck size={17} />{notice}</p>}
      {error && !confirm && <ErrorState message={error} />}
      {query.isPending ? <LoadingState /> : query.isError
        ? <ErrorState message={errorMessage(query.error)} retry={() => { void query.refetch() }} />
        : !active ? <EmptyState title="Rol tapılmadı" /> : <>
          <div className="role-selector" role="group" aria-label="Düzəliş edilən rol">
            {roles.map((role) => <Button key={role.id} variant={active.id === role.id ? 'primary' : 'secondary'}
              aria-pressed={active.id === role.id} disabled={busy || (Boolean(dirty) && active.id !== role.id)} onClick={() => {
                if (role.id === active.id) return
                setDraft({ baseline: role, selected: new Set(role.permissionCodes) })
                setNotice(undefined); setError(undefined)
              }}>{roleLabels[role.name]}</Button>)}
          </div>
          {query.isFetching && <p className="update-indicator" role="status">İcazələr yenilənir…</p>}
          <PermissionMatrix roles={roles} activeRole={active} selection={selection} disabled={busy} toggle={(code) => {
            const next = new Set(selection)
            if (next.has(code)) next.delete(code)
            else next.add(code)
            setDraft({ baseline: active, selected: next })
            setNotice(undefined)
          }} />
          <footer className="matrix-footer">
            <p><LockKeyhole size={16} aria-hidden="true" />Administratorun hesab və rol idarəetmə icazələri məcburidir.</p>
            <div className="action-row">
              {dirty && <Button variant="secondary" disabled={busy} onClick={() => {
                const baseline = roles.find((role) => role.id === active.id) ?? active
                setDraft({ baseline, selected: new Set(baseline.permissionCodes) })
              }}>Dəyişiklikləri at</Button>}
              <Button disabled={!dirty || busy} onClick={() => setConfirm(true)}><Save size={16} />İcazələri saxla</Button>
            </div>
          </footer>
        </>}
    </section>
    {confirm && active && <ConfirmDialog title="İcazə dəyişikliklərini saxla?"
      description="Bu rolun istifadəçilərinin yeniləmə sessiyaları ləğv ediləcək. İcazə dəyişiklikləri dərhal qüvvəyə minir."
      label="Yadda saxla" busy={busy} error={error} onClose={() => { setConfirm(false); setError(undefined) }}
      onConfirm={() => { void save(active) }} />}
  </div>
}
