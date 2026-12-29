import { createHmac } from 'node:crypto'

const { ARABYBOT_OTP_PUBLIC_KEY, ARABYBOT_OTP_SECRET } = process.env

// People type Arabic digits too: 0660-0669 and 06f0-06f9 become 0-9, and spaces and signs go.
export const digits = (text) =>
  String(text ?? '')
    .replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (d) => d.charCodeAt(0) & 15)
    .replace(/\D/g, '')

// "0100 123 4567" and "+20 100 123 4567" are the same number: 201001234567.
export function phoneNumber(text, country) {
  const number = digits(text)
  if (number.startsWith('00')) return number.slice(2)
  return number.startsWith('0') ? country + number.slice(1) : number
}

export async function arabybot(path, fields) {
  const body = JSON.stringify(fields)
  const signature = createHmac('sha256', ARABYBOT_OTP_SECRET).update(body).digest('hex')
  const response = await fetch(`https://app.arabybot.com/wa_otp_api/${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Public-Key': ARABYBOT_OTP_PUBLIC_KEY,
      'X-Signature': `sha256=${signature}`,
    },
    body,
    signal: AbortSignal.timeout(20_000),
  })
  return response.json()
}
