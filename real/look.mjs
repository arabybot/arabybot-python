import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('shots', { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1360, height: 860 } })
let n = 0
const see = async (name) => {
  const id = String(++n).padStart(2, '0') + '-' + name
  await page.screenshot({ path: `shots/${id}.png` })
  writeFileSync(`shots/${id}.txt`, (await page.locator('body').ariaSnapshot()).slice(0, 9000))
}
try {
  await page.goto('http://127.0.0.1:8000/', { waitUntil: 'load' }); await page.waitForTimeout(4000); await see('home')
  await page.keyboard.press('Escape'); await page.waitForTimeout(800)
  await page.goto('http://127.0.0.1:8000/connections'); await page.waitForTimeout(4000); await see('connections')
} catch (e) { console.log('stopped:', e.message) }
await browser.close()
