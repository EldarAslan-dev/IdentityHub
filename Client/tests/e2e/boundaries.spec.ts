import { randomUUID } from 'node:crypto'
import { expect, test, type APIRequestContext } from '@playwright/test'
import { adminToken, cookieHeaders, readMail, status } from './fixtures.js'

async function signIn(request: APIRequestContext, origin: string, email: string, password: string) {
  const headers = await cookieHeaders(request, origin)
  await status(await request.post('/api/auth/login', { headers, data: { email, password } }), 200)
  return headers
}

test('parallel registration, refresh reuse and password reset are enforced by the real API', async ({ page, browser, request, baseURL }) => {
  if (!baseURL) throw new Error('Missing Playwright HTTPS base URL.')
  const suffix = randomUUID().slice(0, 8)
  const email = `boundary-${suffix}@example.test`
  const password = randomUUID()
  const newPassword = randomUUID()
  const admin = await adminToken(request, baseURL)
  const register = (value: string) => request.post('/api/auth/register', { data: {
    fullName: 'Demo Sərhəd Testi', email: value, password,
  } })
  const responses = await Promise.all([register(email), register(email.toUpperCase())])
  expect(responses.map((response) => response.status()).sort()).toEqual([201, 409])
  const created = responses.find((response) => response.status() === 201)
  if (!created) throw new Error('Expected registration winner was not found.')
  const userId = (await created.json() as { id: string }).id

  await page.goto('/verify-email')
  await page.getByLabel('İstifadəçi ID-si').fill(userId)
  await page.getByLabel('Təsdiq tokeni').fill('invalid-fixture')
  await page.getByRole('button', { name: 'E-poçtu doğrula' }).click()
  await expect(page.getByRole('alert')).toContainText('yenidən göndərmək mümkün deyil')
  await expect(page.getByRole('button', { name: /yenidən göndər/i })).toHaveCount(0)
  await page.getByLabel('Təsdiq tokeni').fill(await readMail(request, admin, userId, 'verify-email'))
  await page.getByRole('button', { name: 'E-poçtu doğrula' }).click()
  await expect(page.getByRole('heading', { name: 'E-poçt doğrulandı' })).toBeVisible()

  const first = await browser.newContext({ baseURL })
  const second = await browser.newContext({ baseURL })
  try {
    const firstHeaders = await signIn(first.request, baseURL, email, password)
    const replay = await browser.newContext({ baseURL, storageState: await first.storageState() })
    try {
      await status(await first.request.post('/api/auth/refresh', { headers: firstHeaders, data: {} }), 200)
      await status(await replay.request.post('/api/auth/refresh', { headers: firstHeaders, data: {} }), 401)
      await status(await first.request.post('/api/auth/refresh', { headers: firstHeaders, data: {} }), 401)
    } finally { await replay.close() }

    const one = await signIn(first.request, baseURL, email, password)
    const two = await signIn(second.request, baseURL, email, password)
    await page.goto('/forgot-password')
    await page.getByLabel('E-poçt', { exact: true }).fill(email)
    await page.getByRole('button', { name: 'Sıfırlama sorğusu göndər' }).click()
    await expect(page.getByRole('heading', { name: 'Sorğu qəbul edildi' })).toBeVisible()
    await page.getByRole('link', { name: 'Parolu sıfırla' }).click()
    await page.getByLabel('İstifadəçi ID-si').fill(userId)
    await page.getByLabel('Sıfırlama tokeni').fill(await readMail(request, admin, userId, 'reset-password'))
    await page.getByLabel('Yeni parol').fill(newPassword)
    await page.getByRole('button', { name: 'Parolu yenilə' }).click()
    await expect(page.getByRole('heading', { name: 'Parol yeniləndi' })).toBeVisible()
    await status(await first.request.post('/api/auth/refresh', { headers: one, data: {} }), 401)
    await status(await second.request.post('/api/auth/refresh', { headers: two, data: {} }), 401)
    await signIn(first.request, baseURL, email, newPassword)
  } finally {
    await first.close()
    await second.close()
  }
})
