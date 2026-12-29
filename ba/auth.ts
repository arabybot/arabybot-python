import { betterAuth } from 'better-auth'
import { APIError } from 'better-auth/api'
import { phoneNumber } from 'better-auth/plugins'
import { checkCode, sendCode } from './whatsapp'
import Database from 'better-sqlite3'

export const auth = betterAuth({
  database: new Database('app.db'),
  plugins: [
    phoneNumber({
      phoneNumberValidator: (phone) => /^\+[1-9]\d{7,14}$/.test(phone),
      sendOTP: async ({ phoneNumber }, ctx) => {
        const sent = await sendCode(phoneNumber)
        if (!sent.success) throw new APIError('TOO_MANY_REQUESTS', { message: sent.error_code })
        await ctx!.context.internalAdapter.createVerificationValue({
          identifier: `whatsapp:${phoneNumber}`,
          value: sent.request_id,
          expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        })
      },
      verifyOTP: async ({ phoneNumber, code }, ctx) => {
        const sent = await ctx!.context.internalAdapter.findVerificationValue(`whatsapp:${phoneNumber}`)
        return Boolean(sent && (await checkCode(sent.value, code)).success)
      },
      signUpOnVerification: {
        getTempEmail: (phone) => `${phone.slice(1)}@phone.example.com`,
        getTempName: (phone) => phone,
      },
    }),
  ],
})
