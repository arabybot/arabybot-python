import type { Context, Env, Hono, MiddlewareHandler } from 'hono'

export interface WhatsAppOtpOptions {
  /** Public key of the OTP app, `ab_otp_…`. Default: the variable ARABYBOT_OTP_PUBLIC_KEY. */
  publicKey?: string
  /** Secret of the OTP app, `sk_otp_…`; it signs the requests. Default: the variable ARABYBOT_OTP_SECRET. */
  secret?: string
  /** 32 characters or more; it signs the cookies. Default: the variable WHATSAPP_OTP_COOKIE_SECRET. */
  cookieSecret?: string
  /** Language of the message. Default: `ar`. */
  lang?: string
  /** Country codes that may ask for a code, such as `['20', '966']`. The first one completes local numbers. */
  countries?: string[]
  /** Seconds a confirmed number stays confirmed. Default: 86400. With 0 only `onVerified` hears of it. */
  maxAge?: number
  /** Start of the cookies' names. Default: `wa_otp`. */
  cookie?: string
  /** Default: true. Set false only while developing over plain http on something other than localhost. */
  secure?: boolean
  /** Your own limit before a code is sent: return false to refuse with 403. */
  allow?: (c: Context, phone: string) => boolean | Promise<boolean>
  /** Runs after a right code: open your own session here. A Response you return replaces the default answer. */
  onVerified?: (c: Context, phone: string) => Response | void | Promise<Response | void>
  /** Hears of errors the visitor must not see, such as `invalid_key` or `insufficient_balance`. */
  onError?: (c: Context, code: string) => void | Promise<void>
  /** Another `fetch`, for tests. */
  fetch?: typeof fetch
  /** Another address of the API, for tests. */
  api?: string
}

export interface WhatsAppOtp {
  /** `POST /send`, `POST /verify`, `GET /` and `DELETE /`: mount them with `app.route('/phone', otp.routes)`. */
  routes: Hono
  /** Lets a request pass only with a confirmed number, in `c.get('phone')`; answers 401 otherwise. */
  required: MiddlewareHandler<{ Variables: { phone: string } }>
  /** Sets `c.get('phone')` when a number is confirmed, and lets every request pass. */
  optional: MiddlewareHandler<{ Variables: { phone?: string } }>
}

export declare function whatsappOtp<E extends Env = any>(
  options?: WhatsAppOtpOptions | ((c: Context<E>) => WhatsAppOtpOptions),
): WhatsAppOtp

/** Digits only, with the country code; an empty string when it cannot be a phone number. */
export declare function cleanPhone(input: unknown, countries?: string[]): string
