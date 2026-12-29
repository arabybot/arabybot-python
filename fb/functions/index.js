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
  const phone = String(data.phone)
  if (!/^[1-9]\d{7,14}$/.test(phone)) throw new HttpsError('invalid-argument', 'invalid_phone')
  const answer = await arabybot('send', { phone, lang: 'ar' })
  if (!answer.success) throw new HttpsError('resource-exhausted', answer.error_code)
  await sent(phone).set({ requestId: answer.request_id })
  return { sent: true }
})

export const checkWhatsAppCode = onCall({ secrets: [KEY, SECRET] }, async ({ data }) => {
  const phone = String(data.phone)
  if (!/^[1-9]\d{7,14}$/.test(phone)) throw new HttpsError('invalid-argument', 'invalid_phone')
  const requestId = (await sent(phone).get()).get('requestId')
  const answer = requestId && (await arabybot('verify', { request_id: requestId, code: String(data.code) }))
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
