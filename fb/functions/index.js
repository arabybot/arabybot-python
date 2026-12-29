import { createHmac } from 'node:crypto'
import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/https'
import { defineSecret } from 'firebase-functions/params'

initializeApp()
const KEY = defineSecret('ARABYBOT_OTP_PUBLIC_KEY')
const SECRET = defineSecret('ARABYBOT_OTP_SECRET')
const sent = (phone) => getFirestore().doc(`whatsappCodes/${phone}`)
// "٤٨٢٩١٣" and "+966 50 123 4567" become 482913 and 966501234567.
const digits = (text) =>
  String(text).replace(/\p{Nd}/gu, (d) => String(d.codePointAt(0) & 15)).replace(/\D/g, '')

async function arabybot(path, fields) {
  const body = JSON.stringify(fields)
  const signature = createHmac('sha256', SECRET.value()).update(body).digest('hex')
  const response = await fetch(`https://app.arabybot.com/wa_otp_api/${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Public-Key': KEY.value(),
      'X-Signature': `sha256=${signature}`,
    },
    body,
  })
  return response.json()
}

export const sendWhatsAppCode = onCall({ secrets: [KEY, SECRET] }, async ({ data }) => {
  const phone = digits(data.phone)
  const answer = await arabybot('send', { phone, lang: 'ar' })
  if (!answer.success) throw new HttpsError('resource-exhausted', answer.error_code)
  await sent(phone).set({ requestId: answer.request_id })
  return { sent: true }
})

export const checkWhatsAppCode = onCall({ secrets: [KEY, SECRET] }, async ({ data }) => {
  const phone = digits(data.phone)
  const requestId = phone && (await sent(phone).get()).get('requestId')
  const answer = requestId && (await arabybot('verify', { request_id: requestId, code: digits(data.code) }))
  if (!answer?.success) throw new HttpsError('permission-denied', 'wrong_code')
  await sent(phone).delete()

  // The same account that Firebase's own SMS sign-in would have used for this number.
  const auth = getAuth()
  const user = await auth.getUserByPhoneNumber(`+${phone}`).catch((error) => {
    if (error.code !== 'auth/user-not-found') throw error
    return auth.createUser({ phoneNumber: `+${phone}` })
  })
  return { token: await auth.createCustomToken(user.uid) }
})
