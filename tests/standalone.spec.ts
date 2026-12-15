import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'
import { randomUUID } from 'node:crypto'

test('the downloadable wallet runs without fetching any other files', async ({ page, context }) => {
  const files = unzipSync(await readFile(new URL('../docs/Lattice-Testnet4.zip', import.meta.url)))
  expect(Object.keys(files).sort()).toEqual(['Lattice-Testnet4.html', 'THIRD-PARTY-LICENSES.txt'])
  const path = 'http://127.0.0.1:4175/Lattice-Testnet4.html'
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await context.setOffline(true)
  await page.route('**/*', (route) => {
    if (route.request().url() === path)
      return route.fulfill({
        body: Buffer.from(files['Lattice-Testnet4.html']),
        contentType: 'text/html',
      })
    errors.push(route.request().url().split(':')[0] + ' request')
    return route.abort()
  })
  await page.goto(path)
  await expect(page.getByText('Drag to rotate')).toBeVisible()
  const password = randomUUID()
  await page.getByLabel('Wallet name').fill('Offline demo')
  await page.locator('#password').fill(password)
  await page.locator('#confirm').fill(password)
  await page.getByRole('button', { name: 'Create wallet', exact: true }).click()
  await expect(page.getByText('Wallet created', { exact: true })).toBeVisible()
  await expect(page.locator('dialog code').first()).toHaveText(/^tb1q/)
  await page.getByText('Open portfolio', { exact: true }).click()
  await page.reload()
  await expect(page.getByText('Offline demo', { exact: true }).first()).toBeVisible()
  expect(errors).toEqual([])
})
