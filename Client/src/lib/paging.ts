export const pageSize = 20

export function readPage(value: string | null) {
  if (!value || !/^\d{1,6}$/.test(value)) return 1
  const page = Number(value)
  return page > 0 && page <= 100_000 ? page : 1
}
