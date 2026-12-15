// Render the procedural geometry and the public, empty landing page in a clean browser.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
    reducedMotion: 'reduce',
  })
  await page.goto('http://127.0.0.1:3000/')
  await page.waitForSelector('.coin canvas[style*="opacity: 1"]')
  await page.evaluate(() => document.fonts.ready)
  const image = await page.locator('.coin canvas').evaluate((c) => c.toDataURL('image/webp', 0.96))
  await writeFile('public/coin.webp', Buffer.from(image.split(',')[1], 'base64'))
  await mkdir('docs', { recursive: true })
  await page.screenshot({ path: 'docs/generator.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: 'docs/generator-mobile.png', fullPage: true })
} finally {
  await browser.close()
}
