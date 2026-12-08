import { Laptop, LogOut, Smartphone } from 'lucide-react'
import { formatDate } from '../../../lib/format'
import { Button } from '../../../components/ui/Button'
import { StatusBadge } from '../../../components/ui/StatusBadge'
import type { Session } from '../types/session'

function deviceSummary(label: string) {
  const browser = /Edg\//i.test(label) ? 'Edge' : /Firefox\//i.test(label) ? 'Firefox'
    : /Chrome\//i.test(label) ? 'Chrome' : /Safari\//i.test(label) ? 'Safari' : null
  const system = /Android/i.test(label) ? 'Android' : /iPhone|iPad/i.test(label) ? 'iOS'
    : /Windows/i.test(label) ? 'Windows' : /Mac OS/i.test(label) ? 'macOS' : /Linux/i.test(label) ? 'Linux' : null
  return [browser, system].filter(Boolean).join(' · ') ||
    (label === 'Unknown device' || !label.trim() ? 'Naməlum cihaz' : label)
}

export function SessionCard({ item, onRevoke }: { item: Session; onRevoke: () => void }) {
  const Icon = /Android|iPhone|iPad|Mobile/i.test(item.deviceLabel) ? Smartphone : Laptop
  return <li className="session-card">
    <div className="session-device">
      <span className="feature-icon"><Icon size={21} aria-hidden="true" /></span>
      <div><div className="session-title"><h3>{deviceSummary(item.deviceLabel)}</h3>
        {item.isCurrent && <StatusBadge tone="success">Cari sessiya</StatusBadge>}</div>
        <p>Giriş: {formatDate(item.createdAt)}</p>
      </div>
    </div>
    <div className="session-expiry"><span>Bitmə vaxtı</span><strong>{formatDate(item.expiresAt)}</strong></div>
    <Button variant="secondary" onClick={onRevoke}><LogOut size={15} aria-hidden="true" />Ləğv et</Button>
  </li>
}
