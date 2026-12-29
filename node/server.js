import { createHash, randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { arabybot, digits, phoneNumber } from './whatsapp-otp.js'

const COUNTRY = '20' // added to numbers typed without a country code
const MONTH = 30 * 24 * 60 * 60 * 1000

const db = new DatabaseSync('app.db')
db.exec(`
  CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, phone TEXT NOT NULL UNIQUE);
  CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, ends_at INTEGER NOT NULL);
`)

const app = express()
app.use(express.json())
// app.set('trust proxy', 1) // behind Nginx or a load balancer, so that the limit below sees each visitor's address

// What the person is told. Anything about your keys, plan or balance goes to your log instead.
const TELL = {
  missing_phone: [422, 'invalid_phone'],
  invalid_phone: [422, 'invalid_phone'],
  invalid_code: [422, 'wrong_code'],
  too_many_attempts: [410, 'code_expired'],
  expired: [410, 'code_expired'],
  already_resolved: [410, 'code_expired'],
  not_found: [410, 'code_expired'],
  cooldown: [429, 'wait'],
  pool_min_gap: [429, 'wait'],
  rate_limit_phone: [429, 'wait'],
}
function refuse(res, answer) {
  const [status, error] = TELL[answer.error_code] ?? [503, 'unavailable']
  if (status === 503) console.error('ArabyBot:', answer.error_code)
  res.status(status).json({ error, retryAfter: answer.retry_after })
}

// Every code costs money: five requests in a quarter of an hour from one address are enough.
const limit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, message: { error: 'wait' } })

app.post('/auth/whatsapp/send', limit, async (req, res) => {
  const answer = await arabybot('send', { phone: phoneNumber(req.body?.phone, COUNTRY), lang: 'ar' })
  if (!answer.success) return refuse(res, answer)
  res.json({ requestId: answer.request_id })
})

app.post('/auth/whatsapp/check', async (req, res) => {
  const answer = await arabybot('verify', {
    request_id: String(req.body?.requestId ?? ''),
    code: digits(req.body?.code),
  })
  if (!answer.success) return refuse(res, answer)

  // The number the code went to, as ArabyBot says it. Never sign in a number that the browser or the app sends here.
  const phone = answer.phone
  db.prepare('INSERT OR IGNORE INTO users (phone) VALUES (?)').run(phone)
  const user = db.prepare('SELECT id FROM users WHERE phone = ?').get(phone)
  const token = randomBytes(32).toString('base64url')
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(sha256(token), user.id, Date.now() + MONTH)
  res.json({ token })
})

const sha256 = (text) => createHash('sha256').update(text).digest('hex')

// Put it before every route that needs a signed-in person.
function signedIn(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer /, '') ?? ''
  req.user = db
    .prepare('SELECT users.* FROM sessions JOIN users ON users.id = user_id WHERE token_hash = ? AND ends_at > ?')
    .get(sha256(token), Date.now())
  return req.user ? next() : res.status(401).json({ error: 'sign_in' })
}

app.get('/me', signedIn, (req, res) => res.json({ id: req.user.id, phone: req.user.phone }))

app.listen(process.env.PORT ?? 3000)
