// Records the demo video from a running site:
//   node scripts/record-demo.mjs [url] [out-dir]
// Writes a .webm; docs/media holds the mp4 and gif made from it with ffmpeg.

import { chromium } from 'playwright'

const url = process.argv[2] ?? 'https://pagewise-slo.vercel.app/'
const out = process.argv[3] ?? 'demo-out'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: out, size: { width: 1440, height: 900 } },
})
const page = await context.newPage()
await page.goto(url)
await page.locator('.worm').waitFor({ timeout: 30000 })
await pause(2500)

// Sweep the chart: budget spent and burn under the cursor.
const hit = await page.locator('.hit').boundingBox()
await page.mouse.move(hit.x + 20, hit.y + 150)
await page.mouse.move(hit.x + hit.width * 0.6, hit.y + 150, { steps: 60 })
await pause(1200)

// Compare policies in the lanes.
for (const name of ['One-hour burn', 'Error ratio over 1%', 'Workbook multiwindow']) {
  await page.locator('.lane-name', { hasText: name }).first().click()
  await pause(1500)
}

// The outage, every policy side by side.
await page.locator('.incidents').getByRole('button', { name: 'Checkout outage' }).click()
await pause(3200)
await page.getByRole('button', { name: /^Show all/ }).click()
await pause(1200)

// Tune a copy of the workbook policy.
await page.locator('.lane-name', { hasText: 'Workbook multiwindow' }).first().click()
await pause(900)
await page.getByRole('button', { name: 'Tune a copy' }).click()
await pause(900)
const threshold = page.getByLabel('Rule 1 threshold')
await threshold.fill('')
await threshold.pressSequentially('10', { delay: 180 })
await pause(2400)

// Export the rules that were just tested.
await page.getByRole('button', { name: 'Export rules' }).click()
await pause(1500)
await page.locator('.yaml').evaluate((el) => el.scrollTo({ top: 260, behavior: 'smooth' }))
await pause(2800)

await context.close()
await browser.close()
console.log(`video written to ${out}`)
