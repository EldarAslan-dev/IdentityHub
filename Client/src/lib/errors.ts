import axios from 'axios'
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import type { ProblemDetails } from '../types/api'

export function statusOf(error: unknown) {
  return axios.isAxiosError(error) ? error.response?.status : undefined
}

function getProblem(error: unknown) {
  return axios.isAxiosError<ProblemDetails>(error) ? error.response?.data : undefined
}

export function retryAfter(error: unknown, now = Date.now()) {
  if (!axios.isAxiosError(error)) return 0
  const value = error.response?.headers['retry-after']
  if (typeof value !== 'string' || !value.trim()) return 0
  const seconds = Number(value)
  const delay = Number.isFinite(seconds) ? seconds : (Date.parse(value) - now) / 1000
  return Number.isFinite(delay) ? Math.min(86_400, Math.max(0, Math.ceil(delay))) : 0
}

export function errorMessage(error: unknown, overrides: Partial<Record<number, string>> = {}) {
  const status = statusOf(error)
  if (status && overrides[status]) return overrides[status]
  switch (status) {
    case 400: return 'Məlumatları yoxlayıb yenidən cəhd edin.'
    case 401: return 'Giriş təsdiqlənmədi. Məlumatları yoxlayın və ya yenidən daxil olun.'
    case 403: return 'Bu əməliyyat üçün icazəniz yoxdur.'
    case 404: return 'Məlumat tapılmadı və ya artıq əlçatan deyil.'
    case 409: return 'Məlumat dəyişib. Cari vəziyyəti yoxlayın.'
    case 422: return 'Bu dəyişiklik mövcud hesab qaydalarına uyğun deyil.'
    case 429: {
      const delay = retryAfter(error)
      return delay ? `Çoxsaylı cəhd. ${delay} saniyə sonra yenidən cəhd edin.` : 'Çoxsaylı cəhd. Bir qədər sonra yenidən cəhd edin.'
    }
    case 503: return 'Xidmət müvəqqəti əlçatan deyil. Sonra yenidən cəhd edin.'
    default: {
      if (axios.isAxiosError(error) && !error.response) return 'Serverə qoşulmaq olmadı. Bağlantını yoxlayın.'
      const trace = getProblem(error)?.traceId
      return trace && /^[\w:-]{1,100}$/.test(trace) ? `Gözlənilməz xəta. İz ID: ${trace}` : 'Gözlənilməz xəta baş verdi.'
    }
  }
}

export function applyFormErrors<T extends FieldValues>(
  error: unknown, fields: readonly Path<T>[], setError: UseFormSetError<T>,
  labels: Partial<Record<Path<T>, string>> = {},
) {
  const serverErrors = getProblem(error)?.errors
  if (!serverErrors || typeof serverErrors !== 'object') return
  for (const field of fields) {
    if (Object.keys(serverErrors).some((key) => key.split('.').at(-1)?.toLowerCase() === field.toLowerCase())) {
      setError(field, { type: 'server', message: labels[field] ?? 'Bu sahənin dəyərini yoxlayın.' })
    }
  }
}
