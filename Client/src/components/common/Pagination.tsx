import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '../ui/Button'

export function Pagination({ page, size, total, onPage }: { page: number; size: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size))
  return <nav className="pagination" aria-label="Səhifələr">
    <p>{total} nəticə <span aria-hidden="true">·</span> Səhifə {page} / {pages}</p>
    <div>
      <Button variant="secondary" aria-label="Əvvəlki səhifə" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft size={17} /></Button>
      <Button variant="secondary" aria-label="Növbəti səhifə" disabled={page >= pages} onClick={() => onPage(page + 1)}><ChevronRight size={17} /></Button>
    </div>
  </nav>
}
