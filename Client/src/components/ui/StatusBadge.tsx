import type { PropsWithChildren } from 'react'
import { CheckCircle2, Circle, CircleAlert, ShieldAlert } from 'lucide-react'

const icons = { success: CheckCircle2, neutral: Circle, warning: CircleAlert, danger: ShieldAlert }

export function StatusBadge({ tone = 'neutral', children }: PropsWithChildren<{ tone?: keyof typeof icons }>) {
  const Icon = icons[tone]
  return <span className={`badge badge--${tone}`}><Icon size={13} aria-hidden="true" />{children}</span>
}
