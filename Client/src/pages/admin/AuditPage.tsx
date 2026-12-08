import { ClipboardList, Filter, RotateCcw } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router'
import { zodResolver } from '@hookform/resolvers/zod'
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
import { useAuth } from '../../features/auth/hooks/useAuth'
import { useAudit } from '../../features/audit/hooks/useAudit'
import { auditFiltersSchema, bakuDate, type AuditFields } from '../../features/audit/schemas/filters'
import { errorMessage, statusOf } from '../../lib/errors'
import { formatDate } from '../../lib/format'
import { pageSize, readPage } from '../../lib/paging'

function AuditFilterForm({ values, apply }: { values: AuditFields; apply: (next: AuditFields) => void }) {
  const form = useForm<AuditFields>({ resolver: zodResolver(auditFiltersSchema), defaultValues: values })
  return <form className="audit-filters" noValidate onSubmit={form.handleSubmit(apply)}>
    <Input {...form.register('from')} label="Başlanğıc tarixi" type="date" error={form.formState.errors.from?.message} />
    <Input {...form.register('to')} label="Son tarix (xaric)" type="date" error={form.formState.errors.to?.message} />
    <Input {...form.register('action')} label="Əməliyyat kodu" maxLength={80} placeholder="Məs., auth.login" error={form.formState.errors.action?.message} />
    <div className="action-row"><Button variant="secondary" type="submit"><Filter size={16} />Filtrlə</Button>
      <Button variant="ghost" aria-label="Filtrləri sıfırla" onClick={() => {
        const clean = { from: '', to: '', action: '' }; form.reset(clean); apply(clean)
      }}><RotateCcw size={17} /></Button></div>
  </form>
}

function filterParams(filters: AuditFields, page = 1) {
  return {
    ...(filters.from ? { from: filters.from } : {}),
    ...(filters.to ? { to: filters.to } : {}),
    ...(filters.action ? { action: filters.action } : {}),
    ...(page > 1 ? { page: String(page) } : {}),
  }
}

export function AuditPage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const values = { from: params.get('from') ?? '', to: params.get('to') ?? '', action: params.get('action') ?? '' }
  const valid = auditFiltersSchema.safeParse(values).success
  const page = readPage(params.get('page'))
  const audit = useAudit(user?.id, { from: bakuDate(values.from), to: bakuDate(values.to), action: values.action || undefined, page, pageSize }, valid)
  if (statusOf(audit.error) === 403) return <RouteMessage title="Giriş məhduddur">Audit jurnalına baxmaq üçün icazəniz yoxdur.</RouteMessage>
  return <div className="page-stack">
    <PageHeader eyebrow="İDARƏETMƏ / AUDİT" title="Audit jurnalı"
      description="Hesab və giriş təhlükəsizliyi hadisələrini vaxt, əməliyyat və nəticə üzrə nəzərdən keçirin." />
    <section className="panel">
      <header className="panel-header"><div><p className="eyebrow">TƏHLÜKƏSİZLİK HADİSƏLƏRİ</p><h2>Fəaliyyət tarixçəsi</h2>
        <p>Tarix seçilməyibsə son 30 gün göstərilir. Vaxt zonası: Bakı.</p></div><span className="feature-icon"><ClipboardList size={21} /></span></header>
      <AuditFilterForm key={JSON.stringify(values)} values={values} apply={(next) => setParams(filterParams(next))} />
      {!valid ? <ErrorState message="URL-dəki filtrlər etibarsızdır. Tarixləri və əməliyyat kodunu yoxlayın." />
        : audit.isPending ? <LoadingState /> : audit.isError
          ? <ErrorState message={errorMessage(audit.error, { 400: 'Tarix aralığını yoxlayın (maksimum 366 gün).' })}
            retry={() => { void audit.refetch() }} />
          : <>
            {audit.isFetching && <p className="update-indicator" role="status">Audit qeydləri yenilənir…</p>}
            {!audit.data.items.length ? <EmptyState title="Audit qeydi tapılmadı"><p>Tarix aralığını və ya əməliyyat filtrini dəyişin.</p></EmptyState>
              : <Table caption="Audit qeydləri"><thead><tr>
                <th scope="col">Əməliyyat</th><th scope="col">Nəticə</th><th scope="col">Vaxt</th>
                <th scope="col">İcraçı ID-si</th><th scope="col">İz ID</th>
              </tr></thead><tbody>{audit.data.items.map((entry) => <tr key={entry.id}>
                <th scope="row"><code>{entry.action}</code></th>
                <td><StatusBadge tone={entry.outcome === 'succeeded' ? 'success' : 'danger'}>
                  {entry.outcome === 'succeeded' ? 'Uğurlu' : 'Uğursuz'}</StatusBadge></td>
                <td>{formatDate(entry.createdAt)}</td>
                <td>{entry.actorId ? <code className="identity-code">{entry.actorId}</code> : '—'}</td>
                <td><code className="identity-code">{entry.correlationId}</code></td>
              </tr>)}</tbody></Table>}
            <Pagination page={page} size={pageSize} total={audit.data.totalCount}
              onPage={(next) => setParams(filterParams(values, next))} />
          </>}
    </section>
  </div>
}
