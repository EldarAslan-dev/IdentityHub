import { Check, LockKeyhole, Minus } from 'lucide-react'
import { permissionLabels, permissions, roleLabels } from '../../../constants/labels'
import { Table } from '../../../components/ui/Table'
import type { Permission } from '../../../types/auth'
import type { AdminRole } from '../types/admin'

const essential = new Set<Permission>(['users.manage', 'roles.manage'])

export function PermissionMatrix({ roles, activeRole, selection, toggle, disabled }: {
  roles: AdminRole[]; activeRole: AdminRole; selection: ReadonlySet<Permission>; toggle: (code: Permission) => void; disabled?: boolean
}) {
  return <Table caption="Rollar üzrə icazə matrisi">
    <thead><tr><th scope="col">İcazə</th>
      {roles.map((role) => <th key={role.id} scope="col" className="matrix-col">{roleLabels[role.name]}</th>)}
    </tr></thead>
    <tbody>{permissions.map((code) => {
      const [label, description] = permissionLabels[code]
      return <tr key={code}>
        <th scope="row"><strong>{label}</strong><small>{description}</small><code>{code}</code></th>
        {roles.map((role) => {
          if (role.id !== activeRole.id) {
            const checked = role.permissionCodes.includes(code)
            return <td key={role.id} className="matrix-col"><span className={checked ? 'matrix-indicator matrix-indicator--on' : 'matrix-indicator'}>
              {checked ? <Check size={17} aria-label="İcazə verilib" /> : <Minus size={15} aria-label="İcazə verilməyib" />}</span></td>
          }
          const locked = role.name === 'Admin' && essential.has(code)
          return <td key={role.id} className="matrix-col">
            <label className="matrix-toggle"><input type="checkbox" checked={selection.has(code)} disabled={disabled || locked}
              aria-label={`${roleLabels[role.name]}: ${label}`} onChange={() => toggle(code)} />
              {locked && <LockKeyhole size={14} aria-label="Məcburi administrator icazəsi" />}
            </label>
          </td>
        })}
      </tr>
    })}</tbody>
  </Table>
}
