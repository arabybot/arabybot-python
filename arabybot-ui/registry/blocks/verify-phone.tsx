"use client"

import * as React from "react"
import { CircleCheckIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { OtpInput } from "@/components/ui/otp-input"
import { PhoneInput } from "@/components/ui/phone-input"
import { showPhone } from "@/lib/arab-phone"
import { type Locale } from "@/lib/arabic-text"
import { cn } from "@/lib/utils"

type VerifyPhoneLabels = {
  phoneTitle: string
  phoneHint: string
  phone: string
  send: string
  codeTitle: string
  codeHint: string
  code: string
  change: string
  resend: string
  resendIn: string
  wrongCode: string
  notSent: string
  notChecked: string
  done: string
}

const LABELS: Record<Locale, VerifyPhoneLabels> = {
  en: {
    phoneTitle: "Confirm your number",
    phoneHint: "We send a code to it.",
    phone: "Mobile number",
    send: "Send the code",
    codeTitle: "Type the code",
    codeHint: "Sent to",
    code: "Code",
    change: "Change the number",
    resend: "Send it again",
    resendIn: "Send it again in",
    wrongCode: "That is not the code. Check the last message.",
    notSent: "The code was not sent. Try again.",
    notChecked: "The code could not be checked. Try again.",
    done: "Number confirmed",
  },
  ar: {
    phoneTitle: "أكّد رقمك",
    phoneHint: "سنرسل إليه رمزًا.",
    phone: "رقم المحمول",
    send: "أرسل الرمز",
    codeTitle: "اكتب الرمز",
    codeHint: "أرسلناه إلى",
    code: "الرمز",
    change: "تغيير الرقم",
    resend: "أرسله مرة أخرى",
    resendIn: "إعادة الإرسال بعد",
    wrongCode: "هذا ليس الرمز. راجع آخر رسالة.",
    notSent: "لم يُرسل الرمز. حاول مرة أخرى.",
    notChecked: "تعذّر التحقق من الرمز. حاول مرة أخرى.",
    done: "تم تأكيد الرقم",
  },
  fr: {
    phoneTitle: "Confirmez votre numéro",
    phoneHint: "Nous y envoyons un code.",
    phone: "Numéro de mobile",
    send: "Envoyer le code",
    codeTitle: "Saisissez le code",
    codeHint: "Envoyé au",
    code: "Code",
    change: "Changer de numéro",
    resend: "Renvoyer le code",
    resendIn: "Renvoyer dans",
    wrongCode: "Ce n’est pas le bon code. Regardez le dernier message.",
    notSent: "Le code n’a pas été envoyé. Réessayez.",
    notChecked: "Le code n’a pas pu être vérifié. Réessayez.",
    done: "Numéro confirmé",
  },
}

type VerifyPhoneProps = Omit<React.ComponentProps<"form">, "children"> & {
  /** Sends a code to the number. Throw when it could not be sent. */
  sendCode: (phone: string) => Promise<void>
  /** Says whether the code is right. Check it on your server. */
  checkCode: (phone: string, code: string) => Promise<boolean>
  onVerified?: (phone: string) => void
  /** Digits in the code. */
  length?: number
  /** Seconds before another code can be asked for. */
  resendAfter?: number
  defaultCountry?: string
  countries?: readonly string[]
  digits?: "latn" | "arab"
  locale?: Locale
  labels?: Partial<VerifyPhoneLabels>
}

function VerifyPhone({
  sendCode,
  checkCode,
  onVerified,
  length = 6,
  resendAfter = 60,
  defaultCountry,
  countries,
  digits,
  locale = "en",
  labels,
  className,
  ...props
}: VerifyPhoneProps) {
  const words = { ...LABELS[locale], ...labels }
  const id = React.useId()
  const [phone, setPhone] = React.useState("")
  const [code, setCode] = React.useState("")
  const [step, setStep] = React.useState<"phone" | "code" | "done">("phone")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState("")
  const [wait, setWait] = React.useState(0)

  React.useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  async function send() {
    if (!phone || busy) return
    setBusy(true)
    setError("")
    try {
      await sendCode(phone)
      setCode("")
      setStep("code")
      setWait(resendAfter)
    } catch {
      setError(words.notSent)
    } finally {
      setBusy(false)
    }
  }

  async function check(typed: string) {
    setBusy(true)
    setError("")
    try {
      if (await checkCode(phone, typed)) {
        setStep("done")
        onVerified?.(phone)
      } else {
        setError(words.wrongCode)
      }
    } catch {
      setError(words.notChecked)
    } finally {
      setBusy(false)
    }
  }

  const number = <bdi dir="ltr">{showPhone(phone)}</bdi>

  if (step === "done") {
    return (
      <div
        role="status"
        className={cn("flex items-center gap-2 text-sm", className)}
      >
        <CircleCheckIcon
          aria-hidden="true"
          className="size-5 shrink-0 text-emerald-700 dark:text-emerald-400"
        />
        <span className="font-medium">{words.done}</span>
        <span className="text-muted-foreground">{number}</span>
      </div>
    )
  }

  return (
    <form
      {...props}
      data-slot="verify-phone"
      aria-busy={busy}
      onSubmit={(event) => {
        event.preventDefault()
        if (step === "phone") void send()
        else if (code.length === length) void check(code)
      }}
      className={cn("grid w-full max-w-sm gap-4", className)}
    >
      <div className="grid gap-1">
        <h3 className="text-base font-semibold">
          {step === "phone" ? words.phoneTitle : words.codeTitle}
        </h3>
        <p className="text-sm text-muted-foreground">
          {step === "phone" ? (
            words.phoneHint
          ) : (
            <>
              {words.codeHint} {number}
            </>
          )}
        </p>
      </div>

      {step === "phone" ? (
        <div className="grid gap-2">
          <label htmlFor={`${id}-phone`} className="text-sm font-medium">
            {words.phone}
          </label>
          <PhoneInput
            id={`${id}-phone`}
            locale={locale}
            value={phone}
            onValueChange={setPhone}
            defaultCountry={defaultCountry}
            countries={countries}
            required
          />
        </div>
      ) : (
        <div className="grid justify-items-start gap-2">
          <label htmlFor={`${id}-code`} className="text-sm font-medium">
            {words.code}
          </label>
          <OtpInput
            id={`${id}-code`}
            length={length}
            digits={digits}
            value={code}
            onValueChange={(next) => {
              setCode(next)
              setError("")
            }}
            onComplete={(next) => void check(next)}
            readOnly={busy}
            autoFocus
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        </div>
      )}

      <p
        id={`${id}-error`}
        role="alert"
        className="text-sm text-destructive empty:sr-only"
      >
        {error}
      </p>

      {step === "phone" ? (
        <button
          type="submit"
          disabled={!phone || busy}
          className={cn(buttonVariants({ size: "lg" }), "h-10 w-full")}
        >
          {words.send}
        </button>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={wait > 0 || busy}
            onClick={() => void send()}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {wait > 0 ? (
              <>
                {words.resendIn}{" "}
                <bdi dir="ltr" className="tabular-nums">
                  {`${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, "0")}`}
                </bdi>
              </>
            ) : (
              words.resend
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep("phone")
              setError("")
            }}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            {words.change}
          </button>
        </div>
      )}
    </form>
  )
}

export { VerifyPhone, type VerifyPhoneLabels, type VerifyPhoneProps }
