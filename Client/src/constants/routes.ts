export function safeReturnTo(value: string | null | undefined): string {
  if (value === '/account/security') return value
  if (value && /^\/admin\/(users|roles|audit)(\?[^#\\]*)?$/.test(value)) return value
  return '/account/security'
}
