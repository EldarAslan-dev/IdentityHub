import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { adminToken, cookieHeaders, loginUi, noOverflow, readMail, screenshot, status, totp } from './fixtures.js'

test('verified member enrolls MFA, rejects wrong and replayed proofs, and revokes another device', async ({ page, browser, request, baseURL }) => {
  if (!baseURL) throw new Error('Missing Playwright HTTPS base URL.')
  const password = randomUUID()
  const email = `member-${randomUUID().slice(0, 8)}@example.test`
  const admin = await adminToken(request, baseURL)
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.name))

  await page.goto('/register')
  await page.getByLabel('Ad və soyad').fill('Demo Təhlükəsizlik Üzvü')
  await page.getByLabel('E-poçt', { exact: true }).fill(email)
  await page.getByLabel('Parol', { exact: true }).fill(password)
  const registered = page.waitForResponse((response) => response.url().endsWith('/api/auth/register'))
  await page.getByRole('button', { name: 'Hesab yarat' }).click()
  const registration = await registered
  await status(registration, 201)
  const userId = (await registration.json() as { id: string }).id
  await page.getByRole('link', { name: 'E-poçtu doğrula' }).click()
  await page.getByLabel('İstifadəçi ID-si').fill(userId)
  await page.getByLabel('Təsdiq tokeni').fill(await readMail(request, admin, userId, 'verify-email'))
  await page.getByRole('button', { name: 'E-poçtu doğrula' }).click()
  await expect(page.getByRole('heading', { name: 'E-poçt doğrulandı' })).toBeVisible()
  await page.locator('main').getByRole('link', { name: 'Daxil ol' }).click()
  await loginUi(page, email, password)
  await expect(page.getByRole('heading', { name: 'Təhlükəsizlik mərkəzi' })).toBeVisible()

  const second = await browser.newContext({ baseURL })
  try {
    const headers = await cookieHeaders(second.request, baseURL)
    const login = await second.request.post('/api/auth/login', { headers, data: { email, password } })
    await status(login, 200)
    const bearer = (await login.json() as { accessToken: string }).accessToken
    await status(await second.request.get('/api/admin/users', { headers: { Authorization: `Bearer ${bearer}` } }), 403)
    await status(await second.request.get('/api/me', { headers: { Authorization: 'Bearer invalid-fixture' } }), 401)
    await page.getByRole('button', { name: 'Yenilə' }).click()
    await expect(page.locator('.session-card')).toHaveCount(2)
    await expect(page.getByText('Cari sessiya', { exact: true })).toHaveCount(1)
    await screenshot(page, 'security-center-desktop.png')

    await page.setViewportSize({ width: 390, height: 844 })
    await noOverflow(page)
    await screenshot(page, 'security-center-mobile.png')
    const menu = page.getByRole('button', { name: 'Menyunu aç' })
    await menu.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog', { name: 'Menyu' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(menu).toBeFocused()

    await page.locator('.session-card').filter({ hasNotText: 'Cari sessiya' }).getByRole('button', { name: 'Ləğv et' }).click()
    await page.getByRole('button', { name: 'Sessiyanı ləğv et' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Sessiya ləğv edildi.' })).toBeVisible()
    await status(await second.request.post('/api/auth/refresh', { headers, data: {} }), 401)
  } finally { await second.close() }

  await page.getByRole('button', { name: 'MFA quraşdır' }).click()
  await page.getByLabel('Cari parol').fill(password)
  await page.getByRole('button', { name: 'Quraşdırmaya davam et' }).click()
  await expect(page.getByAltText('Authenticator quraşdırma QR kodu')).toBeVisible()
  await page.getByText('Quraşdırma açarını göstər').click()
  const key = await page.locator('.secret-value').innerText()
  await page.getByLabel('Doğrulama kodu').fill(totp(key, Date.now()))
  await page.getByRole('button', { name: 'MFA-nı aktiv et' }).click()
  await expect(page.getByRole('list', { name: 'Birdəfəlik bərpa kodları' }).getByRole('listitem')).toHaveCount(10)
  const recovery = await page.locator('.recovery-grid code').first().innerText()
  await page.getByRole('button', { name: 'Saxladım və bağla' }).click()
  await expect(page).toHaveURL(/\/login$/)

  const loginWithMfa = page.waitForResponse((response) => response.url().endsWith('/api/auth/login'))
  await loginUi(page, email, password)
  const loginProof = await loginWithMfa
  await status(loginProof, 200)
  const challenge = (await loginProof.json() as { challengeToken: string }).challengeToken
  await expect(page).toHaveURL(/\/mfa\/challenge$/)
  await page.getByRole('button', { name: 'Bərpa kodu istifadə et' }).click()
  await page.getByLabel('Bərpa kodu').fill('invalid-fixture')
  await page.getByRole('button', { name: 'Girişi təsdiqlə' }).click()
  await expect(page.getByRole('alert')).toContainText('Kod yanlışdır')
  await page.getByLabel('Bərpa kodu').fill(recovery)
  await page.getByRole('button', { name: 'Girişi təsdiqlə' }).click()
  await expect(page.getByRole('heading', { name: 'Təhlükəsizlik mərkəzi' })).toBeVisible()
  const headers = await cookieHeaders(page.request, baseURL)
  await status(await page.request.post('/api/auth/mfa/challenge', { headers, data: {
    challengeToken: challenge, code: recovery, isRecoveryCode: true,
  } }), 401)

  const persisted = await page.evaluate(() => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage) }))
  expect(persisted).toEqual({ local: [], session: [] })
  await page.locator('.session-card').filter({ hasText: 'Cari sessiya' }).getByRole('button', { name: 'Ləğv et' }).click()
  await page.getByRole('button', { name: 'Sessiyanı ləğv et' }).click()
  await expect(page.getByRole('heading', { name: 'Hesabınıza daxil olun' })).toBeVisible()
  expect(pageErrors).toEqual([])
})
