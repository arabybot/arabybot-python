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
  const search = page.getByPlaceholder(/search/i).last()
  const add = async (word) => { await search.fill(word); await page.waitForTimeout(1500); await page.getByRole('button', { name: 'Add', exact: true }).first().click(); await page.waitForTimeout(2500) }
  const ok = page.getByRole('dialog').getByRole('button', { name: /^add/i })
  const api = async (what, path, init) => { const r = await fetch('http://127.0.0.1:8000' + path, init); const t = await r.text(); console.log(what, r.status, t.slice(0, 90).replace(/\n/g, ' ')); return t }
  await add('arabyhost'); await ok.last().click(); await page.waitForTimeout(3000)
  await page.getByRole('textbox', { name: /Domains, one/ }).fill('arabyhost.com\narabybot.com\nexample.com\nnic.de')
  await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(14000); await see('ah-saved')
  for (const v of ['next_name', 'next_what', 'next_days', 'arabyhost_com_days', 'arabyhost_com_ends', 'arabyhost_com_state', 'arabyhost_com_certificate_days', 'arabybot_com_ends', 'nic_de_state', 'nic_de_certificate_days', 'example_com_ends']) await api(v, `/api/variable/domains/${v}/value`)
  await page.goto('http://127.0.0.1:8000/connections'); await page.waitForTimeout(2500)
  await add('arabybot'); await ok.last().click(); await page.waitForTimeout(3000)
  await page.getByRole('textbox', { name: /^Send key/ }).fill('abk_trial_only')
  await page.getByRole('textbox', { name: /^Usual/ }).fill('+20 100 123 4567, +966 50 123 4567')
  await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(3000); await see('ab-saved')
  await page.goto('http://127.0.0.1:8000/buttons'); await page.waitForTimeout(3000); await see('buttons')
  await page.getByRole('tab', { name: /presets/i }).or(page.getByRole('link', { name: /presets/i })).or(page.getByRole('button', { name: /presets/i })).first().click(); await page.waitForTimeout(2000); await see('presets')
  const cell = async (where) => { const b = await page.getByText(where, { exact: true }).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] }
  const drop = async (name, where) => {
    const from = await page.getByRole('button', { name, exact: true }).first().boundingBox(); const [x, y] = where
    await page.mouse.move(from.x + 30, from.y + 30); await page.mouse.down(); await page.mouse.move(from.x + 10, from.y + 10, { steps: 5 }); await page.mouse.move(x, y, { steps: 15 }); await page.waitForTimeout(300); await page.mouse.up(); await page.waitForTimeout(1200)
  }
  const spots = {}; for (const w of ['1/1', '1/2', '1/3', '2/1', '2/2', '2/3', '2/4']) spots[w] = await cell(w)
  await page.getByRole('button', { name: /^whatsapp ArabyBot/ }).click(); await page.waitForTimeout(1000); await page.getByRole('button', { name: 'Messages' }).click(); await page.waitForTimeout(1200)
  await drop('Send a text', spots['1/1']); await drop('Send an approved template', spots['1/2']); await drop('The last message', spots['1/3']); await see('ab-placed')
  await page.getByRole('button', { name: 'Go back' }).click(); await page.waitForTimeout(800)
  await page.getByRole('button', { name: /^domains ArabyHost/ }).click(); await page.waitForTimeout(1000); await page.getByRole('button', { name: 'Days left' }).click(); await page.waitForTimeout(1200)
  await drop('What ends first', spots['2/1']); await drop('arabyhost.com: the domain', spots['2/2']); await drop('arabyhost.com: the certificate', spots['2/3']); await drop('nic.de: the domain', spots['2/4']); await see('both-placed')
  const v = async (n) => api(n, `/api/variable/whatsapp/${n}/value`)
  await api('press', '/api/location/1/1/1/press', { method: 'POST' }); await page.waitForTimeout(400); await see('on-its-way'); await v('last_result')
  await page.waitForTimeout(2500); await see('sent'); for (const n of ['last_result', 'sent', 'failed', 'last_time', 'last_error']) await v(n)
  await page.waitForTimeout(11000); await see('calm-again')
  await api('press template without a name', '/api/location/1/1/2/press', { method: 'POST' }); await page.waitForTimeout(1500); await see('failed'); for (const n of ['last_result', 'failed', 'last_error']) await v(n)
} catch (e) { console.log('stopped:', e.message) }
await browser.close()
