import { useCallback, useEffect, useState } from 'react'
import { Pencil, Search, UsersRound } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { PageHeader } from '../../components/common/PageHeader'
import { Pagination } from '../../components/common/Pagination'
import { RouteMessage } from '../../components/common/RouteMessage'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { Input } from '../../components/ui/Input'
import { LoadingState } from '../../components/ui/LoadingState'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { Table } from '../../components/ui/Table'
import { roleLabels } from '../../constants/labels'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { adminApi } from '../../features/permissions/api/adminApi'
import { UserRolesDialog } from '../../features/permissions/components/UserRolesDialog'
import { useAdminUsers } from '../../features/permissions/hooks/useAdmin'
import type { AdminUser } from '../../features/permissions/types/admin'
import { errorMessage, statusOf } from '../../lib/errors'
import { initials } from '../../lib/format'
import { pageSize, readPage } from '../../lib/paging'
import { queryClient } from '../../lib/queryClient'
import type { Role } from '../../types/auth'

function UserSearch({ initial, apply }: { initial: string; apply: (value: string) => void }) {
  const [draft, setDraft] = useState(initial)
  const [previous, setPrevious] = useState(initial)
  if (initial !== previous) {
    setPrevious(initial)
    setDraft(initial)
  }
  useEffect(() => {
    if (draft.trim() === initial) return
    const timer = window.setTimeout(() => apply(draft.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [draft, initial, apply])
  return <div className="filter-bar"><Search size={20} aria-hidden="true" />
    <Input label="Ada və ya e-poçta görə axtar" type="search" value={draft} maxLength={100}
      onChange={(event) => setDraft(event.target.value)} placeholder="Ad və ya e-poçt yazın" />
  </div>
}

export function AdminUsersPage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const search = (params.get('search') ?? '').slice(0, 100)
  const page = readPage(params.get('page'))
  const [selected, setSelected] = useState<AdminUser | undefined>()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | undefined>()
  const [notice, setNotice] = useState<string | undefined>()
  const users = useAdminUsers(user?.id, { search, page, pageSize })

  const applySearch = useCallback((value: string) => {
    setParams(value ? { search: value } : {}, { replace: true })
  }, [setParams])

  async function save(target: AdminUser, roles: Role[]) {
    setFailure(undefined)
    setBusy(true)
    try {
      await adminApi.setUserRoles(target.id, roles, target.version)
      setSelected(undefined)
      setNotice('Rol dəyişikliyi saxlanıldı.')
      await queryClient.invalidateQueries({ queryKey: ['admin-users', user?.id] })
      if (target.id === user?.id) await queryClient.invalidateQueries({ queryKey: ['profile', user.id] })
    } catch (error) {
      if (statusOf(error) === 409) {
        const latest = (await users.refetch()).data?.items.find((entry) => entry.id === target.id)
        if (latest) setSelected(latest)
        else setSelected(undefined)
        const conflict = 'Dəyişiklik saxlanmadı: hesab versiyası dəyişib və ya son aktiv administrator qorunur. Cari rolları yoxlayın.'
        setFailure(conflict)
        if (!latest) setNotice(conflict)
      } else setFailure(errorMessage(error))
    } finally { setBusy(false) }
  }

  if (statusOf(users.error) === 403) return <RouteMessage title="Giriş məhduddur">İstifadəçi siyahısına baxmaq üçün icazəniz yoxdur.</RouteMessage>
  return <div className="page-stack">
    <PageHeader eyebrow="İDARƏETMƏ / HESABLAR" title="İstifadəçilər"
      description="Hesabları tapın, onların statusunu və rol təyinatlarını nəzərdən keçirin." />
    <section className="panel">
      <header className="panel-header"><div><p className="eyebrow">HESAB KATALOQU</p><h2>İstifadəçi siyahısı</h2></div>
        <span className="feature-icon"><UsersRound size={21} aria-hidden="true" /></span>
      </header>
      <UserSearch initial={search} apply={applySearch} />
      {notice && <p className="notice" role="status">{notice}</p>}
      {users.isPending ? <LoadingState /> : users.isError
        ? <ErrorState message={errorMessage(users.error)} retry={() => { void users.refetch() }} />
        : <>
          {users.isFetching && <p className="update-indicator" role="status">Siyahı yenilənir…</p>}
          {!users.data.items.length ? <EmptyState title="İstifadəçi tapılmadı"><p>Axtarışı dəyişin və ya başqa səhifəyə keçin.</p></EmptyState>
            : <Table caption="İstifadəçi hesabları"><thead><tr>
              <th scope="col">İstifadəçi</th><th scope="col">Rollar</th><th scope="col">Hesab statusu</th><th scope="col">Əməliyyat</th>
            </tr></thead><tbody>{users.data.items.map((entry) => <tr key={entry.id}>
              <th scope="row"><div className="table-user"><span className="avatar">{initials(entry.fullName)}</span>
                <span><strong>{entry.fullName}</strong><small>{entry.email}</small></span></div></th>
              <td><div className="inline-badges">{entry.roles.map((role) => <span key={role} className="role-pill">{roleLabels[role]}</span>)}</div></td>
              <td><StatusBadge tone={entry.isActive ? 'success' : 'neutral'}>{entry.isActive ? 'Aktiv' : 'Deaktiv'}</StatusBadge>
                <small>{entry.emailConfirmed ? 'E-poçt doğrulanıb' : 'E-poçt doğrulanmayıb'}</small></td>
              <td>{user?.permissions.includes('users.manage') ? <Button variant="secondary" onClick={() => {
                setFailure(undefined); setSelected(entry)
              }} aria-label={`${entry.fullName}: rolu dəyiş`}><Pencil size={14} />Rolu dəyiş</Button> : '—'}</td>
            </tr>)}</tbody></Table>}
          <Pagination page={page} size={pageSize} total={users.data.totalCount} onPage={(next) => {
            setParams({ ...(search ? { search } : {}), ...(next > 1 ? { page: String(next) } : {}) })
          }} />
        </>}
    </section>
    {selected && <UserRolesDialog key={`${selected.id}/${selected.version}`} user={selected} busy={busy} error={failure}
      onClose={() => setSelected(undefined)} onSave={(roles) => { void save(selected, roles) }} />}
  </div>
}
