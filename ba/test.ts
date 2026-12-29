import { getMigrations } from 'better-auth/db/migration'
import { createAuthClient } from 'better-auth/client'
import { phoneNumberClient } from 'better-auth/client/plugins'
import { auth } from './auth'
const { runMigrations } = await getMigrations(auth.options); await runMigrations()
const jar: Record<string,string> = {}
const call = async (path: string, body?: object) => { const r = await auth.handler(new Request('http://localhost:3000/api/auth' + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', origin: 'http://localhost:3000', cookie: Object.entries(jar).map(([k, v]) => k + '=' + v).join('; ') }, body: body && JSON.stringify(body) })); for (const c of r.headers.getSetCookie()) { const [k, ...v] = c.split(';')[0].split('='); jar[k] = v.join('=') } return [r.status, await r.json().catch(() => null)] as const }
const say = (n: string, ok: boolean, x?: unknown) => { console.log(ok ? 'ok  ' : 'FAIL', n, ok ? '' : JSON.stringify(x)); if (!ok) process.exitCode = 1 }
let r = await call('/phone-number/send-otp', { phoneNumber: '+201001234567' }); say('code asked', r[0] === 200, r)
r = await call('/phone-number/verify', { phoneNumber: '+201001234567', code: '111111' }); say('wrong code refused', r[0] === 400, r)
r = await call('/phone-number/verify', { phoneNumber: '+201009999999', code: '482913' }); say('other number refused', r[0] === 400, r)
r = await call('/phone-number/verify', { phoneNumber: '+201001234567', code: '482913' }); say('right code signs in', r[0] === 200 && !!(r[1] as any).token, r)
r = await call('/get-session'); say('session has the number', (r[1] as any)?.user?.phoneNumber === '+201001234567' && (r[1] as any).user.phoneNumberVerified === true, r)
r = await call('/phone-number/verify', { phoneNumber: '+201001234567', code: '482913' }); say('same code twice refused', r[0] === 400, r)
r = await call('/phone-number/send-otp', { phoneNumber: '01001234567' }); say('bad number refused', r[0] === 400, r)
r = await call('/phone-number/send-otp', { phoneNumber: '+201001230000' }); say('limit told', r[0] === 429, r)
r = await call('/phone-number/send-otp', { phoneNumber: '+201001234567' }); r = await call('/phone-number/verify', { phoneNumber: '+201001234567', code: '482913' }); say('second sign-in, same person', r[0] === 200, r)
const client = createAuthClient({ baseURL: 'http://localhost:3000', plugins: [phoneNumberClient()], fetchOptions: { customFetchImpl: async (u: any, i: any) => auth.handler(new Request(u, { ...i, headers: { ...Object.fromEntries(new Headers(i?.headers)), origin: 'http://localhost:3000' } })) } })
const a = await client.phoneNumber.sendOtp({ phoneNumber: '+966501234567' }); const b = await client.phoneNumber.verify({ phoneNumber: '+966501234567', code: '482913' }); say('the client calls', !a.error && !b.error && b.data?.user.phoneNumber === '+966501234567', [a, b])
