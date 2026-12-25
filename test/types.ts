import { Hono } from 'hono'
import { cleanPhone, whatsappOtp } from '../index.js'

type Bindings = { OTP_KEY: string; OTP_SECRET: string; COOKIE_SECRET: string }

const otp = whatsappOtp<{ Bindings: Bindings }>((c) => ({
  publicKey: c.env.OTP_KEY,
  secret: c.env.OTP_SECRET,
  cookieSecret: c.env.COOKIE_SECRET,
  countries: ['20'],
  onVerified: (_, phone) => console.log(phone.length),
}))

const app = new Hono<{ Bindings: Bindings }>()
app.route('/phone', otp.routes)
app.get('/account', otp.required, (c) => c.text(c.get('phone').slice(-4)))
app.get('/home', otp.optional, (c) => c.text(c.get('phone') ?? 'visitor'))
const phone: string = cleanPhone('01001234567', ['20'])
// @ts-expect-error a number is not a list of country codes
cleanPhone(phone, 20)
export default app
