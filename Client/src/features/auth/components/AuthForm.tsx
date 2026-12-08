import { useState, type InputHTMLAttributes } from 'react'
import { useForm, type DefaultValues, type FieldValues, type Path } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { ZodType } from 'zod'
import { ArrowRight } from 'lucide-react'
import { applyFormErrors, errorMessage } from '../../../lib/errors'
import { Button } from '../../../components/ui/Button'
import { ErrorState } from '../../../components/ui/ErrorState'
import { Input } from '../../../components/ui/Input'
import { useCooldown } from '../hooks/useCooldown'

interface Field<T extends FieldValues> {
  name: Path<T>
  label: string
  type?: string
  autoComplete?: string
  inputMode?: InputHTMLAttributes<HTMLInputElement>['inputMode']
  maxLength?: number
  hint?: string
  sensitive?: boolean
}

export function AuthForm<T extends FieldValues>({
  schema, defaults, fields, submit, action, errors, footer,
}: {
  schema: ZodType<T, T>; defaults: DefaultValues<T>; fields: readonly Field<T>[];
  submit: (values: T) => Promise<void>; action: string; errors?: Partial<Record<number, string>>; footer?: React.ReactNode
}) {
  const form = useForm<T>({ resolver: zodResolver(schema), defaultValues: defaults })
  const [failure, setFailure] = useState<string | undefined>()
  const cooldown = useCooldown()
  return <form className="form-stack" noValidate onSubmit={form.handleSubmit(async (values) => {
    setFailure(undefined)
    try {
      await submit(values)
      form.reset()
    } catch (error) {
      for (const field of fields) if (field.sensitive) form.resetField(field.name)
      applyFormErrors(error, fields.map((field) => field.name), form.setError)
      cooldown.registerError(error)
      setFailure(errorMessage(error, errors))
    }
  })}>
    {failure && <ErrorState message={failure} />}
    {fields.map(({ name, label, hint, type, autoComplete, inputMode, maxLength }) =>
      <Input key={name} {...form.register(name)} label={label} hint={hint} type={type}
        autoComplete={autoComplete} inputMode={inputMode} maxLength={maxLength}
        error={form.getFieldState(name, form.formState).error?.message} />)}
    {footer}
    <Button type="submit" busy={form.formState.isSubmitting} disabled={cooldown.remaining > 0}>
      {cooldown.remaining ? `Gözləyin (${cooldown.remaining} san.)` : action}<ArrowRight size={17} aria-hidden="true" />
    </Button>
  </form>
}
