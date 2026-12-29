import { createHmac } from 'node:crypto'
import { createClient } from 'npm:@supabase/supabase-js@2'

const env = (name: string) => Deno.env.get(name)!
const admin = createClient(env('SUPABASE_URL'), JSON.parse(env('SUPABASE_SECRET_KEYS')).default)
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const reply = (body: object, status = 200) => Response.json(body, { status, headers })
// "٤٨٢٩١٣" and "+966 50 123 4567" become 482913 and 966501234567.
const digits = (text = '') =>
  text.replace(/\p{Nd}/gu, (d) => String(d.codePointAt(0)! & 15)).replace(/\D/g, '')

async function arabybot(path: string, fields: object) {
  const body = JSON.stringify(fields)
  const signature = createHmac('sha256', env('ARABYBOT_OTP_SECRET')).update(body).digest('hex')
  const response = await fetch(`https://app.arabybot.com/wa_otp_api/${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Public-Key': env('ARABYBOT_OTP_PUBLIC_KEY'),
      'X-Signature': `sha256=${signature}`,
    },
    body,
  })
  return response.json()
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers })
  const input = await request.json()
  const phone = digits(input.phone)
  const logins = admin.from('whatsapp_logins')

  // First call: send the code and keep the id of the request.
  if (!input.code) {
    const sent = await arabybot('send', { phone, lang: 'ar' })
    if (!sent.success) return reply({ error: sent.error_code, retry_after: sent.retry_after }, 422)
    await logins.upsert({ phone, request_id: sent.request_id })
    return reply({ sent: true })
  }

  // Second call: check what the person typed.
  const { data: login } = await logins.select().eq('phone', phone).maybeSingle()
  const checked = login?.request_id &&
    (await arabybot('verify', { request_id: login.request_id, code: digits(input.code) }))
  if (!checked?.success) return reply({ error: 'wrong_code' }, 422)

  // The first time, make the user. Supabase needs an address, so it gets one that nobody can guess.
  let user = login.user_id && (await admin.auth.admin.getUserById(login.user_id)).data.user
  if (!user) {
    const email = `${crypto.randomUUID()}@phone.example.com`
    const made = await admin.auth.admin.createUser({ email, email_confirm: true, phone, phone_confirm: true })
    if (made.error) return reply({ error: made.error.code }, 409)
    user = made.data.user
  }
  await logins.update({ request_id: null, user_id: user.id }).eq('phone', phone)

  const link = await admin.auth.admin.generateLink({ type: 'magiclink', email: user.email })
  if (link.error) return reply({ error: 'sign_in_failed' }, 500)
  return reply({ token_hash: link.data.properties.hashed_token })
})
