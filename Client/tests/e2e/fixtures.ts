import { createHmac } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { expect, type APIRequestContext, type Page } from '@playwright/test'

export function required(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`Required isolated fixture configuration: ${name}`)
  return value
}

export async function status(response: { status(): number }, expected: number) {
  expect(response.status()).toBe(expected)
}

export async function cookieHeaders(request: APIRequestContext, origin: string) {
  const csrf = await request.get('/api/auth/csrf')
  await status(csrf, 200)
  const body = await csrf.json() as { requestToken: string }
  return { Origin: origin, 'X-CSRF-TOKEN': body.requestToken }
}

export async function adminToken(request: APIRequestContext, origin: string) {
  const login = await request.post('/api/auth/login', { headers: await cookieHeaders(request, origin), data: {
    email: required('E2E_ADMIN_EMAIL'), password: required('E2E_ADMIN_PASSWORD'),
  } })
  await status(login, 200)
  return (await login.json() as { accessToken: string }).accessToken
}

export async function readMail(request: APIRequestContext, token: string, userId: string, purpose: string) {
  const response = await request.get('/api/dev/mail', { headers: { Authorization: `Bearer ${token}` } })
  await status(response, 200)
  const entries = await response.json() as { userId: string; purpose: string; token: string }[]
  const message = entries.find((entry) => entry.userId === userId && entry.purpose === purpose)
  if (!message) throw new Error('Expected local fixture message was not found.')
  return message.token
}

export async function loginUi(page: Page, email: string, password: string) {
  if (!page.url().endsWith('/login')) await page.goto('/login')
  await page.getByLabel('E-poçt', { exact: true }).fill(email)
  await page.getByLabel('Parol', { exact: true }).fill(password)
  await page.locator('main').getByRole('button', { name: 'Daxil ol', exact: true }).click()
}

export async function noOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

export async function screenshot(page: Page, name: string) {
  const directory = process.env.E2E_SCREENSHOTS_DIR
  if (!directory) return
  if (await page.locator('dialog[open]').count()) throw new Error('Never capture an open security dialog.')
  await page.evaluate(() => window.scrollTo(0, 0))
  await mkdir(directory, { recursive: true })
  await page.screenshot({ animations: 'disabled', path: resolve(directory, name) })
}

export function totp(key: string, timestamp: number) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let buffer = 0
  let bits = 0
  const bytes: number[] = []
  for (const character of key.trim().toUpperCase()) {
    const value = alphabet.indexOf(character)
    if (value < 0) throw new Error('Invalid fixture key encoding.')
    buffer = (buffer << 5) | value
    bits += 5
    if (bits >= 8) {
      bits -= 8
      bytes.push((buffer >> bits) & 255)
    }
  }
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(timestamp / 30_000)))
  const hash = createHmac('sha1', Buffer.from(bytes)).update(counter).digest()
  const offset = hash.readUInt8(hash.length - 1) & 15
  return ((hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0')
}
