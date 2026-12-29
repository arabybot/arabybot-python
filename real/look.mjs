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
  await page.getByRole('button', { name: 'Close modal' }).click(); await page.waitForTimeout(1000); await see('closed')
  await page.goto('http://127.0.0.1:8000/connections'); await page.waitForTimeout(3000)
  if (await page.getByRole('button', { name: 'Close modal' }).count()) await page.getByRole('button', { name: 'Close modal' }).click()
  await page.waitForTimeout(800); await see('connections')
  const add = page.getByRole('button', { name: /add connection/i }); if (await add.count()) { await add.first().click(); await page.waitForTimeout(2500) }
  await see('add')
  const search = page.getByPlaceholder(/search/i); console.log('search boxes', await search.count())
  await search.last().fill('araby'); await page.waitForTimeout(2500); await see('searched')
} catch (e) { console.log('stopped:', e.message) }
await browser.close()
