import { AlertCircle, RotateCcw } from 'lucide-react'
import { Button } from './Button'

export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div role="alert" className="error-state">
      <AlertCircle size={18} aria-hidden="true" /><p>{message}</p>
      {retry && <Button variant="secondary" onClick={retry}><RotateCcw size={15} />Yenidən yoxla</Button>}
    </div>
  )
}
