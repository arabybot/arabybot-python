// Runs the page's function inside a real Appwrite and signs in with the official browser library.
import { readFileSync } from 'node:fs'
import { Account, Client, Functions } from 'appwrite'
import * as server from 'node-appwrite'

const E = 'http://172.17.0.1/v1'
let bad = 0
const ok = (name, yes, note = '') => { console.log(`${yes ? 'ok  ' : 'FAIL'} ${name}${note ? ' | ' + note : ''}`); if (!yes) bad++ }
let jar = ''
async function console_(method, path, body) {
  const r = await fetch(E + path, { method, headers: { 'content-type': 'application/json', 'x-appwrite-project': 'console', 'x-appwrite-mode': 'default', cookie: jar }, body: body && JSON.stringify(body) })
  const c = r.headers.getSetCookie?.() ?? []
  if (c.length) jar = c.map((x) => x.split(';')[0]).join('; ')
  const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = { raw: t.slice(0, 200) } }
  if (r.status >= 400) console.log('  console', method, path, r.status, JSON.stringify(j).slice(0, 300))
  return j
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const version = await (await fetch(E + '/health/version')).json(); console.log('appwrite', version.version)
await console_('POST', '/account', { userId: 'admin1', email: 'admin@example.com', password: 'a-long-pass-1234', name: 'Admin' })
await console_('POST', '/account/sessions/email', { email: 'admin@example.com', password: 'a-long-pass-1234' })
await console_('POST', '/teams', { teamId: 'org1', name: 'Org' })
const project = await console_('POST', '/projects', { projectId: 'otp', name: 'OTP', teamId: 'org1', region: 'default' })
console.log('project', project.$id)
const scopes = ['functions.read', 'functions.write', 'execution.read', 'execution.write', 'users.read', 'users.write']
let key = await console_('POST', '/projects/otp/keys', { keyId: 'k1', name: 'k', scopes })
if (!key.secret) key = await console_('POST', '/project/keys', { keyId: 'k1', name: 'k', scopes })
console.log('key', !!key.secret)

const admin = new server.Client().setEndpoint(E).setProject('otp').setKey(key.secret)
const functions = new server.Functions(admin); const users = new server.Users(admin)
await functions.create({ functionId: 'whatsapp-login', name: 'WhatsApp login', runtime: 'node-22', execute: ['any'], entrypoint: 'src/main.js', commands: 'npm install', scopes: ['users.read', 'users.write'], timeout: 30 })
await functions.createVariable({ functionId: 'whatsapp-login', variableId: 'v1', key: 'ARABYBOT_OTP_PUBLIC_KEY', value: 'ab_otp_test' }).catch((e) => console.log('var', e.message))
await functions.createVariable({ functionId: 'whatsapp-login', variableId: 'v2', key: 'ARABYBOT_OTP_SECRET', value: 'sk_otp_test', secret: true }).catch((e) => console.log('var', e.message))
const { InputFile } = await import('node-appwrite/file')
let d = await functions.createDeployment({ functionId: 'whatsapp-login', code: InputFile.fromBuffer(readFileSync('fn.tar.gz'), 'fn.tar.gz'), activate: true })
for (let i = 0; i < 60 && !['ready', 'failed'].includes(d.status); i++) { await wait(4000); d = await functions.getDeployment({ functionId: 'whatsapp-login', deploymentId: d.$id }) }
ok('the function was built', d.status === 'ready', d.status + ' ' + String(d.buildLogs || '').slice(-300))

const visitor = () => new Client().setEndpoint(E).setProject('otp')
const call = async (client, body) => {
  const run = await new Functions(client).createExecution({ functionId: 'whatsapp-login', body: JSON.stringify(body) })
  if (run.errors) console.log('  errors', String(run.errors).slice(0, 400))
  let j; try { j = JSON.parse(run.responseBody) } catch { j = { raw: run.responseBody } }
  return { ...j, http: run.responseStatusCode }
}
const login = async (phone, code = '482913') => {
  const client = visitor()
  const a = await call(client, { phone }); if (a.error) return a
  const b = await call(client, { requestId: a.requestId, code }); if (b.error) return b
  if (!b.secret) console.log('  answer:', JSON.stringify({ at: b.at, key: b.key, cause: b.cause, raw: b.raw?.slice(0, 200) }))
  // node keeps no cookies: read the session from the answer header and hand it back, as the browser does
  const r = await fetch(E + '/account/sessions/token', { method: 'POST', headers: { 'content-type': 'application/json', 'x-appwrite-project': 'otp' }, body: JSON.stringify({ tokenId: b.tokenId, secret: b.secret }) })
  const s = await r.json(); let fb = {}; try { fb = JSON.parse(r.headers.get('x-fallback-cookies') || '{}') } catch {}
  const cookie = r.headers.getSetCookie().map((x) => x.split(';')[0]).join('; ')
  const me = await (await fetch(E + '/account', { headers: { 'x-appwrite-project': 'otp', cookie } })).json()
  return { ...b, status: r.status, session: s, me, requestId: a.requestId }
}
let first
try {
  first = await login('966501234567')
  ok('a new person signs in', first.me?.phone === '+966501234567', JSON.stringify({ http: first.http, status: first.status, phone: first.me?.phone, verified: first.me?.phoneVerification, provider: first.session?.provider, err: first.session?.message }))
  ok('the phone is marked verified', first.me?.phoneVerification === true)
  const again = await login('+966 50 123 4567', '٤٨٢٩١٣')
  ok('the same person comes back to the same account, Arabic digits', again.me?.$id && again.me.$id === first.me.$id)
  const wrong = await login('966501234568', '111111'); ok('a wrong code is refused', wrong.error === 'wrong_code' && wrong.http === 401, JSON.stringify(wrong))
  const c = visitor(); const twice = await call(c, { requestId: first.requestId, code: '482913' }); ok('a used code is refused', twice.error === 'wrong_code')
  const none = await call(c, { requestId: 'nothing', code: '482913' }); ok('an invented request is refused', none.error === 'wrong_code')
  const limit = await call(c, { phone: '966500000000' }); ok('a passed limit is reported', limit.error === 'cooldown', JSON.stringify(limit))
  const short = await call(c, { phone: '12' }); ok('a bad number is reported', short.error === 'invalid_phone', JSON.stringify(short))
  const empty = await call(c, {}); ok('an empty request signs nobody in', !empty.secret, JSON.stringify(empty))
  const sms = await users.create({ userId: 'old-sms-user', phone: '+201001234567' }); const back = await login('201001234567')
  ok('somebody who signed up by SMS before gets the old account', back.me?.$id === 'old-sms-user', back.me?.$id)
  { const l = await functions.listExecutions({ functionId: 'whatsapp-login' }); const f = l.executions.find((x) => x.errors); if (f) console.log('  first error:', f.responseStatusCode, f.errors.slice(0, 700)) }
  const all = await users.list(); ok('two people, two accounts', all.total === 2, String(all.total))
  // the exact lines of the page, with the official browser library
  const page = visitor(); const acc = new Account(page)
  const { requestId } = await call(page, { phone: '966501234567' }); const t = await call(page, { requestId, code: '482913' })
  const s = await acc.createSession({ tokenId: t.tokenId, secret: t.secret }); ok('account.createSession of the library accepts it', s.userId === first.me.$id, s.provider)
  let reused = false; try { await acc.createSession({ tokenId: t.tokenId, secret: t.secret }); reused = true } catch (e) { console.log('  second use:', e.message.slice(0, 120)) }
  ok('the sign-in token works once', !reused)
} catch (e) { ok('no exception', false, e.stack?.slice(0, 500)) }
console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0)
