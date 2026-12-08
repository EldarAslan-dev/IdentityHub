import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { ErrorState } from '../ui/ErrorState'

export function ConfirmDialog({ title, description, label, onClose, onConfirm, busy, error, danger = false }: {
  title: string; description: string; label: string; onClose: () => void; onConfirm: () => void; busy?: boolean; error?: string; danger?: boolean
}) {
  return <Dialog title={title} description={description} onClose={onClose} busy={busy}>
    {error && <ErrorState message={error} />}
    <div className="dialog-actions">
      <Button variant="secondary" onClick={onClose} disabled={busy}>İmtina et</Button>
      <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} busy={busy}>{label}</Button>
    </div>
  </Dialog>
}
