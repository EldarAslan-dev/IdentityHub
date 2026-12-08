import { z } from 'zod'

const required = (label: string) => z.string().trim().min(1, `${label} tələb olunur.`)
const password = z.string().min(1, 'Parolu daxil edin.').max(128, 'Maksimum 128 simvol.')
export const newPassword = password.min(12, 'Parol ən azı 12 simvol olmalıdır.')
const email = required('E-poçt').max(254, 'Maksimum 254 simvol.').pipe(z.email('Düzgün e-poçt ünvanı daxil edin.'))
const userId = required('İstifadəçi ID-si').pipe(z.uuid('Düzgün istifadəçi ID-si daxil edin.'))
const token = required('Təsdiq kodu').max(4096, 'Kod çox uzundur.')
export const otp = z.string().trim().regex(/^\d{6}$/, 'Altı rəqəmli kodu daxil edin.')

export const loginSchema = z.object({ email, password })
export const registerSchema = z.object({ fullName: required('Ad və soyad').max(100, 'Maksimum 100 simvol.'), email, password: newPassword })
export const verifySchema = z.object({ userId, token })
export const forgotSchema = z.object({ email })
export const resetSchema = z.object({ userId, token, newPassword })
export const setupSchema = z.object({ password })
export const confirmSchema = z.object({ code: otp })
export const disableSchema = z.object({ password, code: otp })
export const challengeSchema = z.object({ code: required('Kod').max(32, 'Maksimum 32 simvol.'), isRecoveryCode: z.boolean() })
  .superRefine((values, context) => {
    if (!values.isRecoveryCode && !otp.safeParse(values.code).success) {
      context.addIssue({ code: 'custom', path: ['code'], message: 'Altı rəqəmli kodu daxil edin.' })
    }
  })

export type LoginFields = z.infer<typeof loginSchema>
export type RegisterFields = z.infer<typeof registerSchema>
export type VerifyFields = z.infer<typeof verifySchema>
export type ForgotFields = z.infer<typeof forgotSchema>
export type ResetFields = z.infer<typeof resetSchema>
export type SetupFields = z.infer<typeof setupSchema>
export type ConfirmFields = z.infer<typeof confirmSchema>
export type DisableFields = z.infer<typeof disableSchema>
export type ChallengeFields = z.infer<typeof challengeSchema>
