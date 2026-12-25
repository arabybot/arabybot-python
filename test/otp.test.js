import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { test } from 'node:test'
import { Hono } from 'hono'
import { cleanPhone, whatsappOtp } from '../index.js'

const KEYS = { publicKey: 'ab_otp_example', secret: 'sk_otp_example', cookieSecret: 'a sentence of more than 32 characters' }

/** Stands in for ArabyBot's API: the same answers, and it checks the signature like the real one. */
function api(answers = {}) {
  const calls = []
  const stub = async (url, init) => {
    const path = new URL(url).pathname
    const signed = `sha256=${createHmac('sha256', KEYS.secret).update(init.body).digest('hex')}`
    assert.equal(init.headers['X-Signature'], signed)
    assert.equal(init.headers['X-Public-Key'], KEYS.publicKey)
    const body = JSON.parse(init.body)
    calls.push({ path, body })
    const name = path.split('/').pop()
    const own = answers[name]
    if (own) return Response.json({ success: false, ...own }, { status: 400 })
    if (name === 'send') return Response.json({ success: true, request_id: '3f6c2a9e-41b7-4c0d-9a51-7e2b8d4f1c60', expires_in: 300 })
    return body.code === '482913'
      ? Response.json({ success: true, request_id: body.request_id, phone: '201001234567' })
      : Response.json({ success: false, error_code: 'invalid_code', message: '…', attempts_remaining: 2 }, { status: 401 })
  }
  return { stub, calls }
}

function site(options = {}, answers) {
  const { stub, calls } = api(answers)
  const otp = whatsappOtp({ ...KEYS, countries: ['20', '966'], fetch: stub, ...options })
  const app = new Hono()
  app.route('/phone', otp.routes)
  app.get('/account', otp.required, (c) => c.text(`hello ${c.get('phone')}`))
  app.get('/home', otp.optional, (c) => c.text(`hello ${c.get('phone') ?? 'visitor'}`))
  const jar = new Map()
  const ask = async (method, path, body, headers = {}) => {
    const response = await app.request(path, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '),
        ...headers,
      },
      body: body ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    })
    for (const line of response.headers.getSetCookie()) {
      const [, name, value] = line.match(/^([^=]+)=([^;]*)/)
      if (/max-age=0/i.test(line)) jar.delete(name)
      else jar.set(name, value)
    }
    return response
  }
  return { ask, calls, jar }
}

test('a number is confirmed with the code', async () => {
  const { ask, calls, jar } = site()
  assert.equal((await ask('GET', '/account')).status, 401)
  const sent = await ask('POST', '/phone/send', { phone: '٠١٠٠ ١٢٣ ٤٥٦٧' })
  assert.equal(sent.status, 200)
  assert.deepEqual(await sent.json(), { sent: true, phone: '201001234567', expiresIn: 300 })
  assert.deepEqual(calls[0], { path: '/wa_otp_api/send', body: { phone: '201001234567', lang: 'ar' } })
  assert.equal((await ask('GET', '/account')).status, 401)
  const wrong = await ask('POST', '/phone/verify', { code: '000000' })
  assert.equal(wrong.status, 422)
  assert.deepEqual(await wrong.json(), { error: 'wrong_code', attemptsLeft: 2 })
  const right = await ask('POST', '/phone/verify', { code: '٤٨٢ ٩١٣' })
  assert.deepEqual(await right.json(), { verified: true, phone: '201001234567' })
  assert.equal(await (await ask('GET', '/account')).text(), 'hello 201001234567')
  assert.equal(await (await ask('GET', '/home')).text(), 'hello 201001234567')
  assert.deepEqual([...jar.keys()], ['wa_otp_verified'])
  assert.equal((await ask('DELETE', '/phone')).status, 204)
  assert.equal((await ask('GET', '/account')).status, 401)
  assert.equal(await (await ask('GET', '/home')).text(), 'hello visitor')
})

test('the cookie of a sent code cannot be renamed to a confirmed one', async () => {
  const { ask, jar } = site()
  await ask('POST', '/phone/send', { phone: '+20 100 123 4567' })
  jar.set('wa_otp_verified', jar.get('wa_otp_sent'))
  assert.equal((await ask('GET', '/account')).status, 401)
})

test('a changed or expired cookie does not count', async () => {
  const { ask, jar } = site({ maxAge: 1 })
  await ask('POST', '/phone/send', { phone: '+20 100 123 4567' })
  await ask('POST', '/phone/verify', { code: '482913' })
  assert.equal((await ask('GET', '/account')).status, 200)
  const kept = jar.get('wa_otp_verified')
  jar.set('wa_otp_verified', kept.replace('201001234567', '201001234568'))
  assert.equal((await ask('GET', '/account')).status, 401)
  jar.set('wa_otp_verified', kept)
  await new Promise((done) => setTimeout(done, 1100))
  assert.equal((await ask('GET', '/account')).status, 401)
})

test('only JSON is read, so another site cannot order codes with a form', async () => {
  const { ask, calls } = site()
  const form = await ask('POST', '/phone/send', 'phone=01001234567', { 'Content-Type': 'application/x-www-form-urlencoded' })
  assert.equal(form.status, 415)
  assert.equal((await ask('POST', '/phone/send', '{"phone":"01001234567"}', { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await ask('POST', '/phone/send', '{')).status, 415)
  assert.equal(calls.length, 0)
})

test('other countries and your own limit are refused before a code is sent', async () => {
  const seen = []
  const { ask, calls } = site({ allow: (c, phone) => (seen.push(phone), false) })
  assert.equal((await ask('POST', '/phone/send', { phone: '+44 7700 900123' })).status, 422)
  assert.equal((await ask('POST', '/phone/send', { phone: '01001234567' })).status, 403)
  assert.deepEqual(seen, ['201001234567'])
  assert.equal(calls.length, 0)
})

test('waiting times reach the visitor; the owner’s errors do not', async () => {
  const wait = site({}, { send: { error_code: 'cooldown', retry_after: 42 } })
  const slow = await wait.ask('POST', '/phone/send', { phone: '01001234567' })
  assert.equal(slow.status, 429)
  assert.equal(slow.headers.get('Retry-After'), '42')
  assert.deepEqual(await slow.json(), { error: 'wait', retryAfter: 42 })
  const heard = []
  const broke = site({ onError: (c, code) => void heard.push(code) }, { send: { error_code: 'insufficient_balance' } })
  const answer = await broke.ask('POST', '/phone/send', { phone: '01001234567' })
  assert.equal(answer.status, 503)
  assert.deepEqual(await answer.json(), { error: 'unavailable' })
  assert.deepEqual(heard, ['insufficient_balance'])
})

test('after too many wrong codes the visitor starts again', async () => {
  const { ask, jar } = site({}, { verify: { error_code: 'too_many_attempts' } })
  await ask('POST', '/phone/send', { phone: '01001234567' })
  assert.equal((await ask('POST', '/phone/verify', { code: '111111' })).status, 429)
  assert.equal(jar.size, 0)
  assert.equal((await ask('POST', '/phone/verify', { code: '482913' })).status, 410)
})

test('onVerified opens your own session', async () => {
  const { ask, jar } = site({ maxAge: 0, onVerified: (c, phone) => c.json({ session: phone }) })
  await ask('POST', '/phone/send', { phone: '01001234567' })
  assert.deepEqual(await (await ask('POST', '/phone/verify', { code: '482913' })).json(), { session: '201001234567' })
  assert.equal(jar.size, 0)
})

test('keys come from the environment, and a short cookie secret is refused', async () => {
  const { stub } = api()
  const app = new Hono()
  app.route('/phone', whatsappOtp({ fetch: stub }).routes)
  const post = (vars) =>
    app.request(
      '/phone/send',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"phone":"+201001234567"}' },
      vars,
    )
  const vars = { ARABYBOT_OTP_PUBLIC_KEY: KEYS.publicKey, ARABYBOT_OTP_SECRET: KEYS.secret, WHATSAPP_OTP_COOKIE_SECRET: KEYS.cookieSecret }
  Object.assign(process.env, vars)
  assert.equal((await post(vars)).status, 200)
  process.env.WHATSAPP_OTP_COOKIE_SECRET = 'short'
  assert.equal((await post({ ...vars, WHATSAPP_OTP_COOKIE_SECRET: 'short' })).status, 500)
})

test('one form for a number', () => {
  assert.equal(cleanPhone('۰۵۰ ۱۲۳ ۴۵۶۷', ['966']), '966501234567')
  assert.equal(cleanPhone('00966-50-123-4567'), '966501234567')
  assert.equal(cleanPhone('\u202a+966 50 123 4567\u202c'), '966501234567')
  assert.equal(cleanPhone('01001234567'), '')
  assert.equal(cleanPhone('0612345678', ['39']), '390612345678')
  for (const bad of ['', null, 'call me', '+20 10', '+2010012345678901234', { a: 1 }]) assert.equal(cleanPhone(bad, ['20']), '')
})
