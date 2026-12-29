// drives the real server.js over HTTP against the stand-in of ArabyBot's codes API
const S = 'http://127.0.0.1:3000'
let bad = 0
const ok = (name, yes, more = '') => { console.log((yes ? 'ok   ' : 'FAIL ') + name + (yes ? '' : ' ' + JSON.stringify(more))); if (!yes) bad++ }
const post = async (p, b, h = {}) => { const r = await fetch(S + p, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: b === undefined ? undefined : JSON.stringify(b) }); return [r.status, await r.json().catch(() => null)] }
const me = async (t) => { const r = await fetch(S + '/me', { headers: t ? { authorization: 'Bearer ' + t } : {} }); return [r.status, await r.json()] }

let [s, a] = await post('/auth/whatsapp/send', { phone: '\u0660\u0661\u0660\u0660 \u0661\u0662\u0663 \u0664\u0665\u0666\u0667' })
ok('a local number in Arabic digits', s === 200 && a.requestId, [s, a]); const first = a.requestId
let [s2, a2] = await post('/auth/whatsapp/check', { requestId: first, code: '111111' }); ok('a wrong code', s2 === 422 && a2.error === 'wrong_code', [s2, a2])
let [s3, a3] = await post('/auth/whatsapp/check', { requestId: first, code: '\u0664\u0668\u0662\u0669\u0661\u0663', phone: '966500000001' }); ok('the right code in Arabic digits', s3 === 200 && a3.token, [s3, a3])
let [s4, a4] = await me(a3.token); ok('signed in as the number the code went to, not the number in the request', s4 === 200 && a4.phone === '201001234567', [s4, a4])
let [s5, a5] = await post('/auth/whatsapp/check', { requestId: first, code: '482913' }); ok('the same code twice', s5 === 410 && a5.error === 'code_expired', [s5, a5])
let [s6, a6] = await post('/auth/whatsapp/send', { phone: '+20 100 123 4567' }); let [s7, a7] = await post('/auth/whatsapp/check', { requestId: a6.requestId, code: '482913' }); let [, a8] = await me(a7.token)
ok('the same person comes back to the same account', a8.id === a4.id && a7.token !== a3.token, a8)
ok('no token', (await me())[0] === 401); ok('a made-up token', (await me('x'.repeat(43)))[0] === 401)
let [s9, a9] = await post('/auth/whatsapp/send', { phone: '966555550000' }); ok('asked too soon', s9 === 429 && a9.error === 'wait' && a9.retryAfter === 42, [s9, a9])
let [s10, a10] = await post('/auth/whatsapp/send', { phone: '12' }); ok('a number too short', s10 === 422 && a10.error === 'invalid_phone', [s10, a10])
let [s11, a11] = await post('/auth/whatsapp/send', { phone: '966555551111' }); ok('an empty balance is not told to the visitor', s11 === 503 && a11.error === 'unavailable', [s11, a11])
let [s12, a12] = await post('/auth/whatsapp/send', { phone: '966555550001' }); ok('the sixth request from one address', s12 === 429 && a12.error === 'wait', [s12, a12])
let [s13, a13] = await post('/auth/whatsapp/check', {}); ok('no request id', s13 === 410 && a13.error === 'code_expired', [s13, a13])
let [s14] = await post('/auth/whatsapp/check', undefined); ok('no body', s14 === 410, s14)
let r = null; for (let i = 0; i < 1; i++) r = await post('/auth/whatsapp/check', { requestId: first, code: '482913' }); ok('still closed', r[0] === 410)
console.log(bad ? 'FAILED ' + bad : 'all passed')
