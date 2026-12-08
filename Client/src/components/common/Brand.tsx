import { Link } from 'react-router'

export function Brand({ to = '/', subtext = 'Təhlükəsizlik paneli' }: { to?: string; subtext?: string }) {
  return <Link to={to} className="brand"><img src="/brand/identityhub.svg" alt="" width="36" height="36" />
    <span><strong>IdentityHub</strong><small>{subtext}</small></span>
  </Link>
}
