import { expect, it } from 'vitest'
import { auditFiltersSchema, bakuDate } from './filters'

it('maps the half-open Bakı date range to UTC without a browser timezone assumption', () => {
  expect(bakuDate('2026-12-08')).toBe('2026-12-07T20:00:00.000Z')
  expect(bakuDate('2026-02-30')).toBeUndefined()
  expect(auditFiltersSchema.safeParse({ from: '2026-12-08', to: '2026-12-07', action: '' }).success).toBe(false)
  expect(auditFiltersSchema.safeParse({ from: '2026-12-08', to: '2027-12-31', action: '' }).success).toBe(false)
})
