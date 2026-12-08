import { describe, expect, it } from 'vitest'
import { challengeSchema, loginSchema, registerSchema, resetSchema } from './forms'
import { safeReturnTo } from '../../../constants/routes'

describe('IdentityHub form contracts', () => {
  it('trims the identity but preserves the password exactly', () => {
    expect(loginSchema.parse({ email: ' test@example.test ', password: ' password ' })).toEqual({
      email: 'test@example.test', password: ' password ',
    })
  })

  it('rejects invalid email and out-of-range passwords', () => {
    expect(registerSchema.safeParse({ fullName: ' ', email: 'bad', password: 'short' }).success).toBe(false)
    expect(resetSchema.safeParse({ userId: 'wrong', token: 'fixture-token', newPassword: 'x'.repeat(129) }).success).toBe(false)
  })

  it('distinguishes six-digit TOTP from recovery codes', () => {
    expect(challengeSchema.safeParse({ code: '１２３４５６', isRecoveryCode: false }).success).toBe(false)
    expect(challengeSchema.safeParse({ code: '123456', isRecoveryCode: false }).success).toBe(true)
    expect(challengeSchema.safeParse({ code: 'ABCD-EFGH', isRecoveryCode: true }).success).toBe(true)
  })

  it('allows only known internal post-login returns', () => {
    expect(safeReturnTo('/admin/audit?page=2')).toBe('/admin/audit?page=2')
    expect(safeReturnTo('//external.example/admin')).toBe('/account/security')
    expect(safeReturnTo('/verify-email?token=example')).toBe('/account/security')
  })
})
