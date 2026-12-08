import { z } from 'zod'

const date = z.union([z.literal(''), z.iso.date('Düzgün tarix daxil edin.')])
export const auditFiltersSchema = z.object({
  from: date, to: date, action: z.string().trim().max(80, 'Maksimum 80 simvol.'),
}).superRefine(({ from, to }, context) => {
  const first = from ? bakuDate(from) : undefined
  const last = to ? bakuDate(to) : undefined
  if (first && last && (first >= last || Date.parse(last) - Date.parse(first) > 366 * 86_400_000)) {
    context.addIssue({ code: 'custom', path: ['to'], message: 'Son tarix başlanğıcdan sonra, aralıq isə maksimum 366 gün olmalıdır.' })
  }
})

export type AuditFields = z.infer<typeof auditFiltersSchema>

export function bakuDate(value: string) {
  const parsed = z.iso.date().safeParse(value)
  if (!parsed.success || value.startsWith('0000')) return undefined
  return new Date(`${value}T00:00:00+04:00`).toISOString()
}
