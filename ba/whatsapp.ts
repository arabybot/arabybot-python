import { createHmac } from 'node:crypto'

async function arabybot(path: 'send' | 'verify', fields: Record<string, string>) {
  const body = JSON.stringify(fields)
  const signature = createHmac('sha256', process.env.ARABYBOT_OTP_SECRET!).update(body).digest('hex')
  const response = await fetch(`https://app.arabybot.com/wa_otp_api/${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Public-Key': process.env.ARABYBOT_OTP_PUBLIC_KEY!,
      'X-Signature': `sha256=${signature}`,
    },
    body,
  })
  return response.json()
}

export const sendCode = (phone: string) => arabybot('send', { phone, lang: 'ar' })
export const checkCode = (requestId: string, code: string) => arabybot('verify', { request_id: requestId, code })
