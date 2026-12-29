import { createHmac } from 'node:crypto'
import { Client, ID, Query, Users } from 'node-appwrite'

// "٤٨٢٩١٣" and "+966 50 123 4567" become 482913 and 966501234567.
const digits = (text) =>
  String(text).replace(/\p{Nd}/gu, (d) => String(d.codePointAt(0) & 15)).replace(/\D/g, '')

async function arabybot(path, fields) {
  const body = JSON.stringify(fields)
  const signature = createHmac('sha256', process.env.ARABYBOT_OTP_SECRET).update(body).digest('hex')
  const response = await fetch(`https://app.arabybot.com/wa_otp_api/${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Public-Key': process.env.ARABYBOT_OTP_PUBLIC_KEY,
      'X-Signature': `sha256=${signature}`,
    },
    body,
  })
  return response.json()
}

export default async ({ req, res }) => {
  const { phone, requestId, code } = req.bodyJson

  // The button "Send the code"
  if (phone) {
    const answer = await arabybot('send', { phone: digits(phone), lang: 'ar' })
    if (!answer.success) return res.json({ error: answer.error_code }, 400)
    return res.json({ requestId: answer.request_id })
  }

  // The button "Sign in". answer.phone is the number this code was sent to.
  const answer = await arabybot('verify', { request_id: String(requestId), code: digits(code) })
  if (!answer.success) return res.json({ error: 'wrong_code' }, 401)

  const users = new Users(
    new Client()
      .setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT)
      .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)
      .setKey(req.headers['x-appwrite-key'])
  )

  // The same account that Appwrite's own SMS sign-in would have used for this number.
  const number = `+${digits(answer.phone)}`
  const found = await users.list({ queries: [Query.equal('phone', number)] })
  const user = found.users[0] ?? (await users.create({ userId: ID.unique(), phone: number }))
  await users.updatePhoneVerification({ userId: user.$id, phoneVerification: true })

  const token = await users.createToken({ userId: user.$id, length: 64, expire: 60 })
  return res.json({ tokenId: token.$id, secret: token.secret })
}
