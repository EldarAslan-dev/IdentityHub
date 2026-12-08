import { Inbox } from 'lucide-react'
import type { PropsWithChildren } from 'react'

export function EmptyState({ title, children }: PropsWithChildren<{ title: string }>) {
  return <div className="empty-state"><Inbox aria-hidden="true" /><h3>{title}</h3>{children}</div>
}
