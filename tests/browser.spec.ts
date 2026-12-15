import { test, expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { Transaction, TEST_NETWORK, p2wpkh } from '@scure/btc-signer'
import { secp256k1 } from '@noble/curves/secp256k1.js'
import { hex } from '@scure/base'

const password = randomUUID()
const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function create(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Create a Bitcoin wallet' })).toBeVisible()
  await page.getByLabel('Wallet name').fill('Daily')
  await page.locator('#password').fill(password)
  await page.locator('#confirm').fill(password)
  await btn(page, 'Create wallet').click()
  await expect(page.getByText('Wallet created')).toBeVisible()
  const address = await page.locator('dialog code').first().innerText()
  const fp = await page.locator('dialog code').last().innerText()
  expect(address).toMatch(/^tb1q/)
  return { address, fp }
}
async function download(page: Page, name: string) {
  const next = page.waitForEvent('download')
  await btn(page, name).click()
  const file = await next
  return {
    name: file.suggestedFilename(),
    mimeType: 'application/json',
    buffer: await readFile(await file.path()),
  }
}
test('create, save, reload, remove and restore without contacting the network', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const external: string[] = []
  await page.route('https://**', (r) => {
    external.push(r.request().url())
    return r.abort()
  })
  const { address, fp } = await create(page)
  const backup = await download(page, 'Encrypted backup')
  const record = JSON.parse(backup.buffer.toString())
  expect(record.address).toBe(address)
  expect(record.fingerprint).toBe(fp)
  expect(backup.buffer.toString()).not.toContain(password)
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(password)
  await page.getByText('Open portfolio').click()
  await page.reload()
  await expect(page.getByText('Daily')).toBeVisible()
  await btn(page, 'Receive').click()
  await expect(page.locator('.qr svg')).toBeVisible()
  await btn(page, 'Remove wallet').click()
  await page.locator('#password').fill(password)
  await page.locator('[type="checkbox"]').check()
  await btn(page, 'Remove from browser').click()
  await expect(page.getByText('No wallets yet')).toBeVisible()
  await btn(page, 'Import wallet').click()
  await page.locator('input[type=file]').setInputFiles(backup)
  await page.locator('#password').fill(randomUUID())
  const submit = page.locator('dialog').getByRole('button', { name: 'Import wallet' })
  await submit.click()
  await expect(page.getByRole('alert')).toContainText('Incorrect')
  await page.locator('#password').fill(password)
  await submit.click()
  await expect(page.getByText('Wallet restored')).toBeVisible()
  await expect(page.locator('dialog code').first()).toHaveText(address)
  await expect(page.locator('dialog code').last()).toHaveText(fp)
  expect(external).toEqual([])
  expect(errors).toEqual([])
})
test('mobile signing and verification reject modified content', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const { fp } = await create(page)
  await btn(page, 'Close').click()
  await page.locator('nav a[href="#security"]').click()
  await page.locator('textarea').fill('Testnet research')
  await page.locator('#password').fill(password)
  await page.locator('form').getByRole('button', { name: 'Sign message' }).click()
  const proof = await download(page, 'Download proof')
  await btn(page, 'Verify proof').click()
  const input = page.locator('input[type=file]')
  await input.setInputFiles(proof)
  await page.getByLabel('Trusted fingerprint').fill(fp)
  const verify = page.locator('form').getByRole('button', { name: 'Verify proof' })
  await verify.click()
  await expect(page.getByText('Valid ML-DSA-65 signature')).toBeVisible()
  await expect(page.locator('pre')).toHaveText('Testnet research')
  await input.setInputFiles({
    ...proof,
    buffer: Buffer.from(proof.buffer.toString().replace('research', 'tampered')),
  })
  await verify.click()
  await expect(page.getByRole('alert')).toContainText('Verification failed')
})
test('confirmed balances, review and a simulated broadcast with real local signing', async ({
  page,
}) => {
  const { address } = await create(page)
  const recipient = p2wpkh(secp256k1.getPublicKey(secp256k1.utils.randomSecretKey()), TEST_NETWORK)
  const tx = new Transaction()
  tx.addOutputAddress(address, 50000n, TEST_NETWORK)
  tx.addInput({ txid: '10'.repeat(32), index: 1, finalScriptSig: Uint8Array.of(0) })
  const posts: string[] = []
  await page.route('https://mempool.space/**', async (route) => {
    const req = route.request()
    if (req.method() === 'POST') {
      const raw = req.postData()!
      posts.push(raw)
      const signed = Transaction.fromRaw(hex.decode(raw))
      await route.fulfill({ body: signed.id })
    } else if (req.url().endsWith('/utxo')) {
      await route.fulfill({
        json: [
          { txid: tx.id, vout: 0, value: 50000, status: { confirmed: true } },
          { txid: tx.id, vout: 1, value: 100, status: { confirmed: false } },
        ],
      })
    } else if (req.url().endsWith('/hex')) await route.fulfill({ body: tx.hex })
    else await route.abort()
  })
  await page.getByText('Open portfolio').click()
  await btn(page, 'Refresh balances').click()
  await expect(page.locator('.total')).toHaveText('50,000 sats')
  await expect(page.locator('.amount small')).toHaveText('100 sats pending')
  await page.locator('.wallet-row a').click()
  await page.getByLabel('Recipient address').fill(recipient.address)
  await page.getByLabel('Amount (sats)').fill('20000')
  await btn(page, 'Review transaction').click()
  await expect(page.getByText('284 sats', { exact: true })).toBeVisible()
  await page.locator('#password').fill(randomUUID())
  await btn(page, 'Sign and broadcast').click()
  await expect(page.getByRole('alert')).toContainText('Incorrect')
  expect(posts).toHaveLength(0)
  await page.locator('#password').fill(password)
  await btn(page, 'Sign and broadcast').click()
  await expect(page.getByText('Broadcast accepted')).toBeVisible()
  expect(posts).toHaveLength(1)
  const signed = Transaction.fromRaw(hex.decode(posts[0]))
  expect(signed.getOutputAddress(0, TEST_NETWORK)).toBe(recipient.address)
  expect(signed.getOutput(0).amount).toBe(20000n)
  expect(signed.hasWitnesses).toBeTruthy()
  const file = await download(page, 'Download ML-DSA proof')
  expect(JSON.parse(file.buffer.toString()).content).toBe(posts[0])
})
test('generator layout, keyboard interaction and pointer rotation', async ({ page }) => {
  await page.goto('/')
  const coin = page.locator('.coin')
  await expect(page.locator('.drag')).toBeVisible()
  await coin.press('ArrowRight')
  await expect(coin).not.toHaveAttribute('aria-valuenow', '0')
  await coin.press('Home')
  await expect(coin).toHaveAttribute('aria-valuenow', '0')
  const box = (await coin.boundingBox())!
  await page.mouse.move(box.x + 130, box.y + 130)
  await page.mouse.down()
  await page.mouse.move(box.x + 195, box.y + 130, { steps: 3 })
  await page.mouse.up()
  await expect(coin).not.toHaveAttribute('aria-valuenow', '0')
  for (const width of [1440, 1024, 768, 540, 390, 320]) {
    await page.setViewportSize({ width, height: 830 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBeTruthy()
  }
})

test('key file is separate from encrypted backups and necessary for import', async ({ page }) => {
  await page.goto('/')
  await page.locator('#password').fill(password)
  await page.locator('#confirm').fill(password)
  await page.getByLabel('Require an ML-KEM-768 key file').check()
  const file = await download(page, 'Download new key file')
  await page.getByLabel('Select ML-KEM-768 key file').setInputFiles(file)
  await btn(page, 'Create wallet').click()
  await expect(page.getByText('Wallet created')).toBeVisible()
  const backup = await download(page, 'Encrypted backup')
  const secret = JSON.parse(file.buffer.toString()).seed
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(secret)
  expect(backup.buffer.toString()).not.toContain(secret)
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await btn(page, 'Import wallet').click()
  await page.getByLabel('Select encrypted backup').setInputFiles(backup)
  await page.locator('#password').fill(password)
  await page.getByLabel('Select ML-KEM-768 key file').setInputFiles(file)
  await btn(page, 'Import wallet').click()
  await expect(page.getByText('Wallet restored')).toBeVisible()
  await page.getByText('Open portfolio').click()
  await btn(page, 'Create wallet').click()
  await page.locator('#password').fill(password)
  await page.locator('#confirm').fill(password)
  await page.locator('dialog').getByRole('button', { name: 'Create wallet' }).click()
  await page.getByText('Open portfolio').click()
  await expect(page.locator('.wallet-row')).toHaveCount(2)
})

test('inline form switches clear secrets and the new disclosures work on a narrow screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 760 })
  await page.goto('/')
  await page.locator('#password').fill(password)
  await btn(page, 'About post-quantum key files').click()
  await expect(page.locator('.option small')).toContainText('ML-KEM-768')
  await btn(page, 'Import wallet').click()
  await expect(page.locator('#password')).toHaveValue('')
  await expect(page.getByLabel('Select encrypted backup')).toHaveCount(1)
  await btn(page, 'Create wallet').click()
  await expect(page.locator('#password')).toHaveValue('')
  await btn(page, 'Settings').click()
  await page.getByLabel('Floating coin animation').uncheck()
  await btn(page, 'Done').click()
  await page.reload()
  await expect(page.locator('.floating')).toHaveCSS('animation-name', 'none')
  await page.locator('nav a[href="#security"]').click()
  await page.getByText('Optional key file', { exact: true }).click()
  await expect(page.locator('details[open] p')).toContainText('ML-KEM-768')
  await expect(page.locator('details[open] p')).toBeVisible()
})
