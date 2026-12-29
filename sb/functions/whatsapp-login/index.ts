import { createHmac } from 'node:crypto'
import { createClient } from 'npm:@supabase/supabase-js@2'

const secret = Deno.env.get('ARABYBOT_OTP_SECRET')!
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const reply = (body: object, status = 200) => Response.json(body, { status, headers })
const sign = (text: string) => createHmac('sha256', secret).update(text).digest('hex')

async function arabybot(path: string, fields: object) {
  const body = JSON.stringify(fields)
  const response = await fetch(`https://app.arabybot.com/wa_otp_api/${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Public-Key': Deno.env.get('ARABYBOT_OTP_PUBLIC_KEY')!,
      'X-Signature': `sha256=${sign(body)}`,
    },
    body,
  })
  return response.json()
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers })
  const { phone, code } = await request.json()
  if (!/^[1-9]\d{7,14}$/.test(phone)) return reply({ error: 'invalid_phone' }, 422)

  // First call: send the code and remember which request belongs to this number.
  if (!code) {
    const sent = await arabybot('send', { phone, lang: 'ar' })
    if (!sent.success) return reply({ error: sent.error_code, retry_after: sent.retry_after }, 429)
    await admin.from('whatsapp_codes').upsert({ phone, request_id: sent.request_id })
    return reply({ sent: true })
  }

  // Second call: check the code, then open a session for the owner of the number.
  const { data: sent } = await admin.from('whatsapp_codes').select('request_id').eq('phone', phone).maybeSingle()
  const checked = sent && (await arabybot('verify', { request_id: sent.request_id, code }))
  if (!checked?.success) return reply({ error: 'wrong_code' }, 422)
  await admin.from('whatsapp_codes').delete().eq('phone', phone)

  // Nobody can guess this address, so nobody can sign up with it before the owner of the number.
  const email = `${sign(phone)}@phone.example.com`
  const made = await admin.auth.admin.createUser({ email, email_confirm: true, phone, phone_confirm: true })
  if (made.error && made.error.code !== 'email_exists') return reply({ error: made.error.code }, 409)
  const link = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  if (link.error) return reply({ error: 'sign_in_failed' }, 500)
  return reply({ token_hash: link.data.properties.hashed_token })
})
