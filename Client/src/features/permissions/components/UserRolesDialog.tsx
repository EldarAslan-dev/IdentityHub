import { useState } from 'react'
import { CircleAlert } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { Dialog } from '../../../components/ui/Dialog'
import { ErrorState } from '../../../components/ui/ErrorState'
import { roleLabels } from '../../../constants/labels'
import type { Role } from '../../../types/auth'
import type { AdminUser } from '../types/admin'

export function UserRolesDialog({ user, onClose, onSave, busy, error }: {
  user: AdminUser; onClose: () => void; onSave: (roles: Role[]) => void; busy: boolean; error?: string
}) {
  const [roles, setRoles] = useState(() => new Set(user.roles))
  const plan = (['Member', 'Admin'] as const).filter((role) => roles.has(role))
  const dirty = plan.length !== user.roles.length || plan.some((role) => !user.roles.includes(role))

  return <Dialog title="İstifadəçinin rollarını dəyiş" description={user.fullName} onClose={onClose} busy={busy}>
    {error && <ErrorState message={error} />}
    <form className="form-stack" onSubmit={(event) => {
      event.preventDefault()
      if (plan.length && dirty && !busy) onSave(plan)
    }}>
      <fieldset className="check-group"><legend>Hesab rolları</legend>
        {(['Member', 'Admin'] as const).map((role) => <label key={role} className="checkbox-row">
          <input type="checkbox" checked={roles.has(role)} disabled={busy || (role === 'Admin' && !user.roles.includes('Admin'))}
            onChange={(event) => {
              const next = new Set(roles)
              if (event.target.checked) next.add(role)
              else next.delete(role)
              setRoles(next)
            }} />{roleLabels[role]}</label>)}
      </fieldset>
      {!plan.length && <p className="field-error">Ən azı bir rol seçin.</p>}
      <p className="notice notice--warning"><CircleAlert size={18} aria-hidden="true" />Administrator rolu yalnız ilkin konfiqurasiya ilə verilir. Son aktiv administratorun rolu götürülə bilməz.</p>
      <div className="dialog-actions">
        <Button variant="secondary" onClick={onClose} disabled={busy}>İmtina et</Button>
        <Button type="submit" busy={busy} disabled={!dirty || !plan.length}>Dəyişikliyi saxla</Button>
      </div>
    </form>
  </Dialog>
}
