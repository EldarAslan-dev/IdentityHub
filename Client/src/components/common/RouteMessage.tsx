import { ShieldAlert } from 'lucide-react'
import { Link } from 'react-router'
import type { PropsWithChildren } from 'react'

export function RouteMessage({ title, children, home = '/account/security' }: PropsWithChildren<{ title: string; home?: string }>) {
  return <section className="route-message" aria-labelledby="route-message-title">
    <span className="feature-icon"><ShieldAlert size={26} aria-hidden="true" /></span>
    <h1 id="route-message-title">{title}</h1><p>{children}</p>
    <Link to={home} className="button button--primary">Əsas səhifəyə qayıt</Link>
  </section>
}
