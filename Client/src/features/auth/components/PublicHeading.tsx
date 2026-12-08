import type { LucideIcon } from 'lucide-react'

export function PublicHeading({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return <header className="public-heading"><span className="feature-icon"><Icon size={24} aria-hidden="true" /></span>
    <p className="eyebrow">IDENTITYHUB HESABI</p><h1>{title}</h1><p>{description}</p>
  </header>
}
