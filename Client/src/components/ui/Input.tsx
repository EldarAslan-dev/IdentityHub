import { useId, type ComponentProps } from 'react'

type Props = ComponentProps<'input'> & { label: string; error?: string; hint?: string }

export function Input({ label, error, hint, id, ref, className = '', ...props }: Props) {
  const identifier = useId()
  const inputId = id ?? identifier
  return (
    <div className={`field ${className}`}>
      <label htmlFor={inputId}>{label}</label>
      <input {...props} id={inputId} ref={ref} aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined} />
      {error ? <p className="field-error" id={`${inputId}-error`}>{error}</p>
        : hint && <p className="field-hint" id={`${inputId}-hint`}>{hint}</p>}
    </div>
  )
}
