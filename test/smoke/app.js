// The same small app for Bun, Deno and Cloudflare Workers; the API is a stand-in, so nothing leaves the machine.
import { Hono } from 'hono'
import { whatsappOtp } from '../../index.js'

const api = async (url, init) => {
  if (!/^sha256=[0-9a-f]{64}$/.test(init.headers['X-Signature'])) return Response.json({ success: false, error_code: 'bad_signature' })
  const { code } = JSON.parse(init.body)
  if (String(url).endsWith('/send')) return Response.json({ success: true, request_id: 'r-1', expires_in: 300 })
  return Response.json(code === '482913' ? { success: true } : { success: false, error_code: 'invalid_code', attempts_remaining: 2 })
}

const otp = whatsappOtp({ countries: ['20'], fetch: api })
const app = new Hono()
app.route('/phone', otp.routes)
app.get('/account', otp.required, (c) => c.text(`hello ${c.get('phone')}`))
export default app
