import { useEffect, useId, useRef, type PropsWithChildren } from 'react'
import { X } from 'lucide-react'

type Props = PropsWithChildren<{ title: string; description?: string; onClose: () => void; busy?: boolean }>

export function Dialog({ title, description, onClose, busy, children }: Props) {
  const node = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = node.current
    const previous = document.activeElement
    dialog?.showModal()
    return () => {
      dialog?.close()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [])

  return (
    <dialog ref={node} className="dialog" aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}
      onClick={(event) => { if (!busy && event.target === event.currentTarget) onClose() }}>
      <div className="dialog-panel">
        <header className="dialog-head">
          <div><h2 id={titleId}>{title}</h2>{description && <p id={descriptionId}>{description}</p>}</div>
          <button type="button" className="icon-button" aria-label="Pəncərəni bağla" onClick={onClose} disabled={busy}><X size={20} /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
