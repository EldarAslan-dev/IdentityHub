import { expect, test } from '@playwright/test'
import { loginUi, noOverflow, required, screenshot, status } from './fixtures.js'

test('admin edits the real permission matrix, rejects stale writes, and reads audit on desktop and tablet', async ({ page }) => {
  await loginUi(page, required('E2E_ADMIN_EMAIL'), required('E2E_ADMIN_PASSWORD'))
  await expect(page.getByRole('heading', { name: 'Təhlükəsizlik mərkəzi' })).toBeVisible()
  await page.getByRole('link', { name: 'İstifadəçilər' }).click()
  await expect(page.getByRole('heading', { name: 'İstifadəçilər', exact: true })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Ada və ya e-poçta görə axtar' }).fill(required('E2E_ADMIN_EMAIL'))
  const row = page.getByRole('row').filter({ hasText: required('E2E_ADMIN_EMAIL') })
  await expect(row).toBeVisible()
  await row.getByRole('button', { name: /rolu dəyiş/ }).click()
  await page.getByRole('checkbox', { name: 'Üzv' }).check()
  await page.getByRole('checkbox', { name: 'Administrator' }).uncheck()
  await page.getByRole('button', { name: 'Dəyişikliyi saxla' }).click()
  await expect(page.getByRole('alert')).toContainText('son aktiv administrator')
  await page.keyboard.press('Escape')

  const listed = page.waitForResponse((response) => response.url().endsWith('/api/admin/roles') && response.request().method() === 'GET')
  await page.getByRole('link', { name: 'Rollar və icazələr' }).click()
  const list = await listed
  await status(list, 200)
  const roles = await list.json() as { id: string; name: string; permissionCodes: string[]; version: string }[]
  const member = roles.find((role) => role.name === 'Member')
  if (!member) throw new Error('Isolated Member role is missing.')
  const bearer = (await list.request().allHeaders()).authorization
  await expect(page.getByRole('table', { name: 'Rollar üzrə icazə matrisi' })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Administrator: Rolları idarə etmək' })).toBeDisabled()
  await page.getByRole('button', { name: 'Üzv', exact: true }).click()
  const permission = page.getByRole('checkbox', { name: 'Üzv: İstifadəçiləri görmək' })
  if (await permission.isChecked()) await permission.uncheck()
  else await permission.check()
  await page.getByRole('button', { name: 'İcazələri saxla' }).click()
  await page.getByRole('button', { name: 'Yadda saxla' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'İcazə dəyişiklikləri saxlanıldı.' })).toBeVisible()
  await status(await page.request.put(`/api/admin/roles/${member.id}/permissions`, {
    headers: { Authorization: bearer }, data: { permissionCodes: member.permissionCodes, version: member.version },
  }), 409)
  await screenshot(page, 'permission-matrix-desktop.png')

  await page.getByRole('link', { name: 'Audit jurnalı' }).click()
  await page.getByLabel('Əməliyyat kodu').fill('admin.role.permissions')
  const filtered = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return url.pathname === '/api/admin/audit' && url.searchParams.get('action') === 'admin.role.permissions'
  })
  await page.getByRole('button', { name: 'Filtrlə', exact: true }).click()
  await status(await filtered, 200)
  const auditTable = page.getByRole('table', { name: 'Audit qeydləri' })
  await expect(auditTable.getByRole('row', { name: /admin\.role\.permissions/ }).first()).toBeVisible()
  await expect(auditTable.getByRole('cell', { name: 'Uğurlu', exact: true }).first()).toBeVisible()
  await screenshot(page, 'audit-desktop.png')
  for (const width of [768, 360, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await noOverflow(page)
  }

  await page.context().setOffline(true)
  await page.getByLabel('Əməliyyat kodu').fill('auth.login')
  await page.getByRole('button', { name: 'Filtrlə', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Serverə qoşulmaq olmadı.')
  await page.context().setOffline(false)
  await page.getByRole('button', { name: 'Yenidən yoxla' }).click()
  await expect(page.getByRole('table', { name: 'Audit qeydləri' })).toBeVisible()

  await page.getByRole('button', { name: 'Hesabdan çıx' }).click()
  const logout = page.waitForResponse((response) => response.url().endsWith('/api/auth/logout'))
  await page.getByRole('button', { name: 'Çıxış et' }).click()
  await status(await logout, 204)
  await expect(page.getByRole('heading', { name: 'Hesabınıza daxil olun' })).toBeVisible()
})
