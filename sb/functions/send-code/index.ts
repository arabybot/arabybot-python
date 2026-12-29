import { Webhook } from 'npm:standardwebhooks@1'

const hook = new Webhook(Deno.env.get('SEND_SMS_HOOK_SECRET')!.replace('v1,whsec_', ''))

Deno.serve(async (request) => {
  const text = await request.text()
  let event
  try {
    event = hook.verify(text, Object.fromEntries(request.headers))
  } catch {
    return Response.json({ error: { http_code: 401, message: 'Not signed by Supabase' } }, { status: 401 })
  }

  const code = event.sms.otp
  const response = await fetch('https://app.arabybot.com/api/v1/messages/template', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${Deno.env.get('ARABYBOT_SEND_KEY')}`,
    },
    body: JSON.stringify({
      to: event.user.phone,
      template: 'login_code',
      language: 'ar',
      variables: [code],
      buttons: [code],
    }),
  })
  if (!response.ok) {
    return Response.json({ error: { http_code: 500, message: 'The code was not sent' } }, { status: 500 })
  }
  return Response.json({})
})
