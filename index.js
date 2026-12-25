import { Hono } from 'hono'
import { env } from 'hono/adapter'
import { deleteCookie, getSignedCookie, setSignedCookie } from 'hono/cookie'

const API = 'https://app.arabybot.com'
const encoder = new TextEncoder()

/** Arabic-Indic (٠-٩) and Persian (۰-۹) digits, as phones in Arabic countries type them. */
const latinDigits = (text) => text.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) & 15))

/**
 * One form for a phone number: digits only, with the country code. Returns '' when it cannot be a phone number.
 * A number that starts with a single 0 gets the first country of the list; Italy keeps its 0.
 */
export function cleanPhone(input, countries = []) {
  let digits = latinDigits(String(input ?? '')).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\s().\-/]/g, '')
  if (!/^(\+|00)?\d+$/.test(digits)) return ''
  const international = /^(\+|00)/.test(digits)
  digits = digits.replace(/^(\+|00)/, '')
  if (!international && digits.startsWith('0')) {
    if (!countries.length) return ''
    digits = String(countries[0]) + (String(countries[0]) === '39' ? digits : digits.slice(1))
  }
  if (!/^[1-9]\d{7,14}$/.test(digits)) return ''
  return countries.length && !countries.some((code) => digits.startsWith(String(code))) ? '' : digits
}

async function signature(secret, body) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(body)))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** What the visitor is told. Everything else (keys, plan, balance) is for the owner only and becomes "unavailable". */
const ANSWERS = {
  invalid_phone: [422, 'invalid_phone'],
  missing_phone: [422, 'invalid_phone'],
  country_not_served: [422, 'invalid_phone'],
  invalid_code: [422, 'wrong_code'],
  too_many_attempts: [429, 'too_many_attempts'],
  cooldown: [429, 'wait'],
  rate_limit_phone: [429, 'wait'],
  rate_limit_app: [429, 'wait'],
  pool_min_gap: [429, 'wait'],
  expired: [410, 'code_expired'],
  not_found: [410, 'code_expired'],
  already_resolved: [410, 'code_expired'],
}

/**
 * @param {import('./index.d.ts').WhatsAppOtpOptions | ((c: import('hono').Context) => import('./index.d.ts').WhatsAppOtpOptions)} options
 */
export function whatsappOtp(options = {}) {
  const read = (c) => {
    const given = typeof options === 'function' ? options(c) : options
    const vars = env(c)
    const o = {
      lang: 'ar',
      countries: [],
      maxAge: 86400,
      cookie: 'wa_otp',
      secure: true,
      ...given,
      publicKey: given.publicKey ?? vars.ARABYBOT_OTP_PUBLIC_KEY,
      secret: given.secret ?? vars.ARABYBOT_OTP_SECRET,
      cookieSecret: given.cookieSecret ?? vars.WHATSAPP_OTP_COOKIE_SECRET,
    }
    if (!o.cookieSecret || o.cookieSecret.length < 32) {
      throw new Error('hono-whatsapp-otp: cookieSecret (or WHATSAPP_OTP_COOKIE_SECRET) needs 32 characters or more')
    }
    return o
  }

  // A signature covers the value, not the cookie's name. So each value starts with what it is for: without that, the
  // "sent" cookie of a number nobody confirmed could be renamed to the "verified" one.
  const save = (c, o, purpose, parts, seconds) =>
    setSignedCookie(
      c,
      `${o.cookie}_${purpose}`,
      [purpose, Math.floor(Date.now() / 1000) + seconds, ...parts].join('.'),
      o.cookieSecret,
      { path: '/', httpOnly: true, secure: o.secure, sameSite: 'Lax', maxAge: seconds },
    )

  const load = async (c, o, purpose) => {
    const value = await getSignedCookie(c, o.cookieSecret, `${o.cookie}_${purpose}`)
    if (!value) return null
    const [kind, until, ...parts] = value.split('.')
    return kind === purpose && Number(until) > Date.now() / 1000 ? parts : null
  }

  const forget = (c, o, purpose) => deleteCookie(c, `${o.cookie}_${purpose}`, { path: '/', secure: o.secure })

  const call = async (c, o, path, fields) => {
    if (!o.publicKey) throw new Error('hono-whatsapp-otp: publicKey (or ARABYBOT_OTP_PUBLIC_KEY) is missing')
    const body = JSON.stringify(fields)
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Public-Key': o.publicKey }
    if (o.secret) headers['X-Signature'] = `sha256=${await signature(o.secret, body)}`
    try {
      const response = await (o.fetch ?? fetch)(`${o.api ?? API}/wa_otp_api/${path}`, {
        method: 'POST',
        headers,
        body,
        signal: AbortSignal.timeout(15000),
      })
      const answer = await response.json()
      return answer && typeof answer === 'object' ? answer : { success: false, error_code: 'unreadable' }
    } catch {
      return { success: false, error_code: 'unreachable' }
    }
  }

  const refuse = async (c, o, answer) => {
    const [status, error] = ANSWERS[answer.error_code] ?? [503, 'unavailable']
    if (status === 503) {
      if (o.onError) await o.onError(c, answer.error_code)
      else console.error(`hono-whatsapp-otp: ${answer.error_code}`)
    }
    const told = { error }
    if (answer.retry_after > 0 && status === 429) {
      told.retryAfter = answer.retry_after
      c.header('Retry-After', String(answer.retry_after))
    }
    if (error === 'wrong_code' && Number.isInteger(answer.attempts_remaining)) told.attemptsLeft = answer.attempts_remaining
    return c.json(told, status)
  }

  // Only JSON: a form on another site cannot send it without asking first, so it cannot order codes in a visitor's name.
  const input = async (c) => {
    if (!/^application\/json\b/i.test(c.req.header('content-type') ?? '')) return null
    try {
      const json = await c.req.json()
      return json && typeof json === 'object' ? json : null
    } catch {
      return null
    }
  }

  const routes = new Hono()

  routes.post('/send', async (c) => {
    const o = read(c)
    const json = await input(c)
    if (!json) return c.json({ error: 'json_expected' }, 415)
    const phone = cleanPhone(json.phone, o.countries)
    if (!phone) return c.json({ error: 'invalid_phone' }, 422)
    if (o.allow && !(await o.allow(c, phone))) return c.json({ error: 'not_allowed' }, 403)
    const answer = await call(c, o, 'send', { phone, lang: o.lang })
    if (!answer.success) return refuse(c, o, answer)
    const seconds = answer.expires_in > 0 ? answer.expires_in : 300
    await save(c, o, 'sent', [answer.request_id, phone], seconds)
    return c.json({ sent: true, phone, expiresIn: seconds })
  })

  routes.post('/verify', async (c) => {
    const o = read(c)
    const json = await input(c)
    if (!json) return c.json({ error: 'json_expected' }, 415)
    const sent = await load(c, o, 'sent')
    if (!sent) return c.json({ error: 'code_expired' }, 410)
    const code = latinDigits(String(json.code ?? '')).replace(/\D/g, '')
    if (code.length < 4 || code.length > 8) return c.json({ error: 'wrong_code' }, 422)
    const [requestId, phone] = sent
    const answer = await call(c, o, 'verify', { request_id: requestId, code })
    if (!answer.success) {
      if (['too_many_attempts', 'expired', 'not_found', 'already_resolved'].includes(answer.error_code)) forget(c, o, 'sent')
      return refuse(c, o, answer)
    }
    forget(c, o, 'sent')
    if (o.maxAge > 0) await save(c, o, 'verified', [phone], o.maxAge)
    const own = o.onVerified ? await o.onVerified(c, phone) : undefined
    return own instanceof Response ? own : c.json({ verified: true, phone })
  })

  routes.get('/', async (c) => {
    const found = await load(c, read(c), 'verified')
    return c.json(found ? { verified: true, phone: found[0] } : { verified: false })
  })

  routes.delete('/', (c) => {
    forget(c, read(c), 'verified')
    return c.body(null, 204)
  })

  const required = async (c, next) => {
    const found = await load(c, read(c), 'verified')
    if (!found) return c.json({ error: 'phone_not_verified' }, 401)
    c.set('phone', found[0])
    await next()
  }

  const optional = async (c, next) => {
    const found = await load(c, read(c), 'verified')
    if (found) c.set('phone', found[0])
    await next()
  }

  return { routes, required, optional }
}
