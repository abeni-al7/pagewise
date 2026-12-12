// Captures the app's main states for design review: node scripts/capture.mjs <url> <out-dir>
import { chromium } from 'playwright'

const [url = 'http://localhost:5184/', out = '../.impeccable/review'] = process.argv.slice(2)
const browser = await chromium.launch()
const errors = []

async function page(width, height) {
  const p = await browser.newPage({ viewport: { width, height } })
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await p.goto(url)
  await p.waitForSelector('.worm')
  await p.waitForTimeout(400)
  return p
}

const d = await page(1440, 900)
await d.screenshot({ path: `${out}/desktop.png` })
await d.screenshot({ path: `${out}/desktop-full.png`, fullPage: true })

// Hover readout over the brownout.
const hit = await d.locator('.hit').boundingBox()
await d.mouse.move(hit.x + hit.width * 0.56, hit.y + 120)
await d.waitForTimeout(150)
await d.screenshot({ path: `${out}/desktop-hover.png` })

// Focus an incident from the innings table.
await d.getByRole('button', { name: 'Checkout outage' }).click()
await d.waitForTimeout(300)
await d.screenshot({ path: `${out}/desktop-incident.png` })
await d.getByRole('button', { name: /^Show all/ }).click()

// Drag a span to start a new incident.
await d.mouse.move(hit.x + hit.width * 0.2, hit.y + 100)
await d.mouse.down()
await d.mouse.move(hit.x + hit.width * 0.26, hit.y + 100, { steps: 6 })
await d.mouse.up()
await d.waitForTimeout(200)
await d.screenshot({ path: `${out}/desktop-new-incident.png` })

// Tune a copy of the workbook policy and loosen it.
await d.getByRole('button', { name: 'Close panel' }).click()
await d.getByRole('button', { name: 'Tune a copy' }).click()
await d.getByLabel('Rule 1 threshold').fill('10')
await d.waitForTimeout(300)
await d.screenshot({ path: `${out}/desktop-tuned.png` })
await d.getByLabel('Rule 1 long window').fill('1x')
await d.waitForTimeout(150)
await d.screenshot({ path: `${out}/desktop-rule-error.png` })
await d.getByLabel('Rule 1 long window').fill('1h')

// Export.
await d.getByRole('button', { name: 'Export rules' }).click()
await d.waitForTimeout(200)
await d.screenshot({ path: `${out}/desktop-export.png` })

// Explain without a key, and the share panel.
await d.getByRole('button', { name: 'Explain with Gemini' }).click()
await d.screenshot({ path: `${out}/desktop-explain.png` })
await d.getByRole('button', { name: 'Share a link' }).click()
await d.screenshot({ path: `${out}/desktop-share.png` })

// Bad upload.
await d.locator('input[type=file]').setInputFiles({ name: 'latency.csv', mimeType: 'text/csv', buffer: Buffer.from('timestamp,latency\n1767225600,3\n') })
await d.waitForTimeout(200)
await d.screenshot({ path: `${out}/desktop-upload-error.png` })

const t = await page(1024, 800)
await t.screenshot({ path: `${out}/tablet.png`, fullPage: true })
await t.locator('.incidents').getByRole('button', { name: 'Checkout outage' }).click()
await t.waitForTimeout(500)
await t.screenshot({ path: `${out}/tablet-incident.png` })

const m = await page(390, 844)
await m.screenshot({ path: `${out}/mobile.png` })
await m.screenshot({ path: `${out}/mobile-full.png`, fullPage: true })
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
await m.locator('.score-blocks').last().getByRole('button', { name: /Checkout outage/ }).click()
await m.waitForTimeout(500)
await m.screenshot({ path: `${out}/mobile-incident.png` })

await browser.close()
console.log(JSON.stringify({ errors, mobileOverflow: overflow }))
