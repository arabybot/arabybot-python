// npm test: the real server.js in a process of its own, with the stand-in of ArabyBot's codes API
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const file = (name) => fileURLToPath(new URL(name, import.meta.url))
const folder = mkdtempSync(join(tmpdir(), 'otp-'))
const SERVER = 'http://127.0.0.1:3917'
let server

before(async () => {
  server = spawn(process.execPath, ['--import', new URL('fake-arabybot.js', import.meta.url).href, file('../server.js')], {
    cwd: folder,
    env: { ...process.env, PORT: '3917' },
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  for (let i = 0; i < 50; i++) {
    if (await fetch(SERVER + '/me').catch(() => null)) return
    await new Promise((done) => setTimeout(done, 100))
  }
  throw new Error('the server did not start')
})
after(() => {
  server.kill()
  rmSync(folder, { recursive: true, force: true })
})

async function post(path, fields) {
  const response = await fetch(`${SERVER}/auth/whatsapp/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
  })
  return { status: response.status, ...(await response.json()) }
}
const me = async (token) => {
  const response = await fetch(SERVER + '/me', { headers: { Authorization: `Bearer ${token}` } })
  return { status: response.status, ...(await response.json()) }
}

test('sign in with a local number and a code, both in Arabic digits', async () => {
  const { requestId } = await post('send', { phone: '٠١٠٠ ١٢٣ ٤٥٦٧' })
  assert.deepEqual(await post('check', { requestId, code: '111111' }), { status: 422, error: 'wrong_code' })

  // Somebody else's number in this request changes nothing: the session belongs to the number the code went to.
  const { token } = await post('check', { requestId, code: '٤٨٢٩١٣', phone: '966500000001' })
  const person = await me(token)
  assert.equal(person.phone, '201001234567')
  assert.deepEqual(await post('check', { requestId, code: '482913' }), { status: 410, error: 'code_expired' })

  const again = await post('send', { phone: '+20 100 123 4567' })
  const second = await post('check', { requestId: again.requestId, code: '482913' })
  assert.equal((await me(second.token)).id, person.id)
  assert.notEqual(second.token, token)
})

test('what the visitor is told, and what stays in the log', async () => {
  assert.deepEqual(await post('send', { phone: '966555550000' }), { status: 429, error: 'wait', retryAfter: 42 })
  assert.deepEqual(await post('send', { phone: '12' }), { status: 422, error: 'invalid_phone' })
  assert.deepEqual(await post('send', { phone: '966555551111' }), { status: 503, error: 'unavailable' })
  assert.deepEqual(await post('send', { phone: '966555550001' }), { status: 429, error: 'wait' }, 'the sixth request')
  assert.deepEqual(await post('check', {}), { status: 410, error: 'code_expired' })
  assert.equal((await me('x'.repeat(43))).status, 401)
})
