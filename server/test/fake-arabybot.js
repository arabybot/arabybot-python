// Stands in for ArabyBot's codes API inside the same process, so that the server can be tried without an account and
// without sending anything. It checks the signature as the real one does. Every code is 482913.
import { createHmac, randomUUID } from 'node:crypto'

process.env.ARABYBOT_OTP_PUBLIC_KEY = 'ab_otp_demo'
process.env.ARABYBOT_OTP_SECRET = 'sk_otp_demo'

const codes = new Map()
const real = globalThis.fetch

globalThis.fetch = async (url, options = {}) => {
  if (!String(url).startsWith('https://app.arabybot.com/wa_otp_api/')) return real(url, options)
  const answer = (status, body) => Response.json(body, { status })
  const no = (status, error_code, more) => answer(status, { success: false, error_code, ...more })

  const signature = createHmac('sha256', 'sk_otp_demo').update(options.body).digest('hex')
  if (options.headers['X-Public-Key'] !== 'ab_otp_demo') return no(401, 'invalid_key')
  if (options.headers['X-Signature'] !== `sha256=${signature}`) return no(401, 'bad_signature')
  const fields = JSON.parse(options.body)

  if (String(url).endsWith('/send')) {
    if (!/^[1-9]\d{7,14}$/.test(fields.phone)) return no(422, 'invalid_phone')
    if (fields.phone.endsWith('0000')) return no(429, 'cooldown', { retry_after: 42 })
    if (fields.phone.endsWith('1111')) return no(402, 'insufficient_balance')
    const id = randomUUID()
    codes.set(id, { phone: fields.phone, tries: 0 })
    console.log(`WhatsApp to +${fields.phone}: your code is 482913`)
    return answer(200, { success: true, request_id: id, expires_in: 300 })
  }

  const code = codes.get(fields.request_id)
  if (!code) return no(404, 'not_found')
  if (code.used) return no(410, 'already_resolved')
  if (++code.tries > 5) return no(429, 'too_many_attempts')
  if (fields.code !== '482913') return no(401, 'invalid_code', { attempts_remaining: 5 - code.tries })
  code.used = true
  return answer(200, { success: true, request_id: fields.request_id, phone: code.phone })
}
