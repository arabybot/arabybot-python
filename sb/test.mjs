import { createClient } from '@supabase/supabase-js'
const url = process.env.API_URL, key = process.env.ANON_KEY
const say = (n, ok, x) => { console.log(ok ? 'ok  ' : 'FAIL', n, ok ? '' : JSON.stringify(x)?.slice(0, 600)); if (!ok) process.exitCode = 1 }
const fresh = () => createClient(url, key, { auth: { persistSession: false } })
const supabase = fresh(), phone = '201001234567'
const err = async (r) => r.error?.context?.json ? await r.error.context.json().catch(() => String(r.error)) : r.error && String(r.error)
let r = await supabase.functions.invoke('whatsapp-login', { body: { phone } }); say('code asked', r.data?.sent === true, [r.data, await err(r)])
r = await supabase.functions.invoke('whatsapp-login', { body: { phone, code: '111111' } }); say('wrong code refused', (await err(r))?.error === 'wrong_code', r.data)
r = await supabase.functions.invoke('whatsapp-login', { body: { phone: '201009999999', code: '482913' } }); say('other number refused', !!r.error, r.data)
r = await supabase.functions.invoke('whatsapp-login', { body: { phone, code: '482913' } }); say('right code answers a token', !!r.data?.token_hash, [r.data, r.error && await err(r)])
let s = await supabase.auth.verifyOtp({ token_hash: r.data?.token_hash, type: 'email' }); say('session opened, with the number', s.data?.user?.phone === phone, [s.error, s.data?.user]); const id = s.data?.user?.id
r = await supabase.functions.invoke('whatsapp-login', { body: { phone, code: '482913' } }); say('same code twice refused', !!r.error, r.data)
let t = await fresh().from('whatsapp_codes').select('*'); say('the table is closed to visitors', (t.data ?? []).length === 0, t)
await supabase.functions.invoke('whatsapp-login', { body: { phone } }); t = await supabase.from('whatsapp_codes').select('*'); say('and to signed-in people', (t.data ?? []).length === 0, t)
r = await supabase.functions.invoke('whatsapp-login', { body: { phone, code: '482913' } }); s = await supabase.auth.verifyOtp({ token_hash: r.data?.token_hash, type: 'email' }); say('second sign-in is the same person', s.data?.user?.id === id && !!id, [s.error, s.data?.user?.id])
r = await supabase.functions.invoke('whatsapp-login', { body: { phone: '201001230000' } }); say('limit told', (await err(r))?.retry_after === 42, r)
r = await supabase.functions.invoke('whatsapp-login', { body: { phone: '0100' } }); say('bad number refused', (await err(r))?.error === 'invalid_phone', r)
// the second way: Supabase's own codes, sent by the hook
const own = fresh(); let o = await own.auth.signInWithOtp({ phone: '+966501234567' }); say('hook: Supabase asked for a code', !o.error, String(o.error))
const log = await (await fetch('http://127.0.0.1:9999/log')).json(); const m = log.filter((x) => x[0].includes('template')).pop(); const j = m && JSON.parse(m[1]); say('hook: the message has the number and the code', j?.to === '966501234567' && /^\d{6}$/.test(j?.variables?.[0]) && j.buttons[0] === j.variables[0], m)
o = await own.auth.verifyOtp({ phone: '+966501234567', token: j?.variables?.[0], type: 'sms' }); say('hook: that code signs in', o.data?.user?.phone === '966501234567', [String(o.error)])
const f = await fetch(url + '/functions/v1/send-code', { method: 'POST', body: '{}', headers: { authorization: 'Bearer ' + key } }); say('hook: unsigned call refused', f.status === 401, f.status)
