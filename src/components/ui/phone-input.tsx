"use client"

import { ChevronDownIcon } from "lucide-react"
import * as React from "react"
import { cn } from "@/lib/utils"

type Locale = "ar" | "en" | "fr"

const ARABIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g

/** Arabic (٠١٢) and Persian (۰۱۲) digits become 012. Everything else stays. */
function toLatinDigits(text: string): string {
  return text.replace(ARABIC_DIGITS, (digit) =>
    String(digit.charCodeAt(0) & 0xf)
  )
}

/** The plural form a language uses for a number: Arabic has six. */
function pluralOf(
  locale: Locale,
  count: number,
  forms: Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }
): string {
  const form = forms[new Intl.PluralRules(locale).select(count)] ?? forms.other
  return form.replace("{n}", String(count))
}

type ArabCountry = {
  /** ISO 3166-1 code, as in "EG". */
  code: string
  /** Calling code without the plus. */
  dial: string
  /** A mobile number without the calling code and without the leading zero. */
  mobile: RegExp
  /** How many digits that number may have. */
  length: readonly [min: number, max: number]
  /** How people space it out. */
  groups: readonly number[]
  example: string
  name: Record<Locale, string>
}

// Written from the numbering plans of the 22 Arab League countries. The
// patterns are kept a little wider than the ranges in use, because regulators
// open new ones more often than a copied file is updated.
const ARAB_COUNTRIES: readonly ArabCountry[] = [
  { code: "DZ", dial: "213", mobile: /^[5-7]\d{8}$/, length: [9, 9], groups: [3, 2, 2, 2], example: "551234567", name: { ar: "الجزائر", en: "Algeria", fr: "Algérie" } },
  { code: "BH", dial: "973", mobile: /^[36]\d{7}$/, length: [8, 8], groups: [4, 4], example: "36001234", name: { ar: "البحرين", en: "Bahrain", fr: "Bahreïn" } },
  { code: "KM", dial: "269", mobile: /^[34]\d{6}$/, length: [7, 7], groups: [3, 2, 2], example: "3212345", name: { ar: "جزر القمر", en: "Comoros", fr: "Comores" } },
  { code: "DJ", dial: "253", mobile: /^77\d{6}$/, length: [8, 8], groups: [2, 2, 2, 2], example: "77831001", name: { ar: "جيبوتي", en: "Djibouti", fr: "Djibouti" } },
  { code: "EG", dial: "20", mobile: /^1[0-25]\d{8}$/, length: [10, 10], groups: [2, 4, 4], example: "1001234567", name: { ar: "مصر", en: "Egypt", fr: "Égypte" } },
  { code: "IQ", dial: "964", mobile: /^7[3-9]\d{8}$/, length: [10, 10], groups: [3, 3, 4], example: "7912345678", name: { ar: "العراق", en: "Iraq", fr: "Irak" } },
  { code: "JO", dial: "962", mobile: /^7\d{8}$/, length: [9, 9], groups: [1, 4, 4], example: "790123456", name: { ar: "الأردن", en: "Jordan", fr: "Jordanie" } },
  { code: "KW", dial: "965", mobile: /^(?:[569]\d|41)\d{6}$/, length: [8, 8], groups: [4, 4], example: "50012345", name: { ar: "الكويت", en: "Kuwait", fr: "Koweït" } },
  { code: "LB", dial: "961", mobile: /^(?:3|7\d|81)\d{6}$/, length: [7, 8], groups: [2, 3, 3], example: "71123456", name: { ar: "لبنان", en: "Lebanon", fr: "Liban" } },
  { code: "LY", dial: "218", mobile: /^9[1-6]\d{7}$/, length: [9, 9], groups: [2, 3, 4], example: "912345678", name: { ar: "ليبيا", en: "Libya", fr: "Libye" } },
  { code: "MR", dial: "222", mobile: /^[2-4]\d{7}$/, length: [8, 8], groups: [2, 2, 2, 2], example: "22123456", name: { ar: "موريتانيا", en: "Mauritania", fr: "Mauritanie" } },
  { code: "MA", dial: "212", mobile: /^[67]\d{8}$/, length: [9, 9], groups: [1, 2, 2, 2, 2], example: "650123456", name: { ar: "المغرب", en: "Morocco", fr: "Maroc" } },
  { code: "OM", dial: "968", mobile: /^[79]\d{7}$/, length: [8, 8], groups: [4, 4], example: "92123456", name: { ar: "عُمان", en: "Oman", fr: "Oman" } },
  { code: "PS", dial: "970", mobile: /^5[69]\d{7}$/, length: [9, 9], groups: [3, 3, 3], example: "599123456", name: { ar: "فلسطين", en: "Palestine", fr: "Palestine" } },
  { code: "QA", dial: "974", mobile: /^[35-7]\d{7}$/, length: [8, 8], groups: [4, 4], example: "33123456", name: { ar: "قطر", en: "Qatar", fr: "Qatar" } },
  { code: "SA", dial: "966", mobile: /^5\d{8}$/, length: [9, 9], groups: [2, 3, 4], example: "512345678", name: { ar: "السعودية", en: "Saudi Arabia", fr: "Arabie saoudite" } },
  { code: "SO", dial: "252", mobile: /^[1-9]\d{6,8}$/, length: [7, 9], groups: [2, 3, 4], example: "612345678", name: { ar: "الصومال", en: "Somalia", fr: "Somalie" } },
  { code: "SD", dial: "249", mobile: /^(?:9\d|1[0-2])\d{7}$/, length: [9, 9], groups: [2, 3, 4], example: "911231234", name: { ar: "السودان", en: "Sudan", fr: "Soudan" } },
  { code: "SY", dial: "963", mobile: /^(?:9\d|50)\d{7}$/, length: [9, 9], groups: [3, 3, 3], example: "944567890", name: { ar: "سوريا", en: "Syria", fr: "Syrie" } },
  { code: "TN", dial: "216", mobile: /^[2-59]\d{7}$/, length: [8, 8], groups: [2, 3, 3], example: "20123456", name: { ar: "تونس", en: "Tunisia", fr: "Tunisie" } },
  { code: "AE", dial: "971", mobile: /^5[0-8]\d{7}$/, length: [9, 9], groups: [2, 3, 4], example: "501234567", name: { ar: "الإمارات", en: "United Arab Emirates", fr: "Émirats arabes unis" } },
  { code: "YE", dial: "967", mobile: /^7[0-378]\d{7}$/, length: [9, 9], groups: [3, 3, 3], example: "712345678", name: { ar: "اليمن", en: "Yemen", fr: "Yémen" } },
]

type PhoneProblem =
  | "empty"
  | "country" // the calling code is not one of the countries offered
  | "short"
  | "long"
  | "prefix" // the right length, but not how mobile numbers there begin

type ArabPhone = {
  country: ArabCountry
  /** What follows the calling code, without the leading zero. */
  national: string
  /** "+201001234567", or an empty string while the number is not complete. */
  e164: string
  problem: PhoneProblem | null
  /** Digits still to be typed when the problem is "short". */
  missing: number
  /** True when the text itself said which country it is from. */
  withCode: boolean
}

function arabCountry(
  code: string,
  countries: readonly ArabCountry[] = ARAB_COUNTRIES
): ArabCountry {
  const wanted = code.toUpperCase()
  return countries.find((country) => country.code === wanted) ?? countries[0]
}

/**
 * Reads a mobile number the way people write it: with a leading zero, with the
 * calling code, with 00, with spaces or dashes, in Arabic or Latin digits.
 */
function readArabPhone(
  text: string,
  fallback: string | ArabCountry = "EG",
  countries: readonly ArabCountry[] = ARAB_COUNTRIES
): ArabPhone {
  const typed = toLatinDigits(text)
    .replace(/[^0-9+]/g, "")
    .replace(/^00/, "+")
  const digits = typed.replace(/\+/g, "")
  let country =
    typeof fallback === "string" ? arabCountry(fallback, countries) : fallback

  if (!digits) {
    return {
      country,
      national: "",
      e164: "",
      problem: "empty",
      missing: country.length[0],
      withCode: false,
    }
  }

  let national = digits
  let withCode = false
  const abroad = countries.find((other) => digits.startsWith(other.dial))
  if (typed.startsWith("+")) {
    if (!abroad) {
      // "+2" may still become "+20": only a code that fits no country is wrong.
      const open = countries.some((other) => other.dial.startsWith(digits))
      return {
        country,
        national: digits,
        e164: "",
        problem: open ? "short" : "country",
        missing: country.length[0],
        withCode: false,
      }
    }
    country = abroad
    national = digits.slice(abroad.dial.length)
    withCode = true
  } else if (abroad && !country.mobile.test(digits.replace(/^0/, ""))) {
    // 966512345678 pasted without its plus.
    const rest = digits.slice(abroad.dial.length)
    if (abroad.mobile.test(rest)) {
      country = abroad
      national = rest
      withCode = true
    }
  }
  national = national.replace(/^0/, "")

  const [min, max] = country.length
  const problem: PhoneProblem | null = !national
    ? "short"
    : country.mobile.test(national)
      ? null
      : national.length < min
        ? "short"
        : national.length > max
          ? "long"
          : "prefix"

  return {
    country,
    national,
    e164: problem ? "" : `+${country.dial}${national}`,
    problem,
    missing: Math.max(0, min - national.length),
    withCode,
  }
}

/** "1001234567" becomes "10 0123 4567"; a leading zero is kept if it is there. */
function spacePhone(digits: string, country: ArabCountry): string {
  const zero = digits.startsWith("0") ? 1 : 0
  const parts: string[] = []
  let at = 0
  // Seven digits in Lebanon, starting with 3, have one digit first and not two.
  const first =
    country.code === "LB" && digits[zero] === "3" ? 1 : country.groups[0]
  for (const size of [first + zero, ...country.groups.slice(1)]) {
    if (at >= digits.length) break
    parts.push(digits.slice(at, at + size))
    at += size
  }
  if (at < digits.length) parts.push(digits.slice(at))
  return parts.join(" ")
}

type PhoneInputLabels = {
  country: string
  /** The line under the field. Return an empty string to say nothing. */
  problem: (phone: ArabPhone) => string
}

const LABELS: Record<Locale, PhoneInputLabels> = {
  en: {
    country: "Country",
    problem: ({ problem, missing, country }) => {
      switch (problem) {
        case "short":
          return pluralOf("en", missing, {
            one: "One digit is missing.",
            other: "{n} digits are missing.",
          })
        case "long":
          return `Too many digits for ${country.name.en}.`
        case "prefix":
          return `Mobile numbers in ${country.name.en} do not start like this.`
        case "country":
          return "This calling code is not in the list."
        default:
          return ""
      }
    },
  },
  ar: {
    country: "الدولة",
    problem: ({ problem, missing, country }) => {
      switch (problem) {
        case "short":
          return pluralOf("ar", missing, {
            one: "ينقص الرقم خانة واحدة.",
            two: "ينقص الرقم خانتان.",
            few: "ينقص الرقم {n} خانات.",
            other: "ينقص الرقم {n} خانة.",
          })
        case "long":
          return `الرقم أطول من أرقام ${country.name.ar}.`
        case "prefix":
          return `أرقام المحمول في ${country.name.ar} لا تبدأ هكذا.`
        case "country":
          return "رمز الدولة هذا ليس في القائمة."
        default:
          return ""
      }
    },
  },
  fr: {
    country: "Pays",
    problem: ({ problem, missing, country }) => {
      switch (problem) {
        case "short":
          return pluralOf("fr", missing, {
            one: "Il manque un chiffre.",
            other: "Il manque {n} chiffres.",
          })
        case "long":
          return `Trop de chiffres pour ce pays : ${country.name.fr}.`
        case "prefix":
          return `Les mobiles de ce pays ne commencent pas ainsi : ${country.name.fr}.`
        case "country":
          return "Cet indicatif n’est pas dans la liste."
        default:
          return ""
      }
    },
  },
}

type PhoneInputProps = Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "dir"
> & {
  locale?: Locale
  /** The number in E.164, "+201001234567". */
  value?: string
  defaultValue?: string
  /** Gets E.164, or an empty string while the number is not complete. */
  onValueChange?: (e164: string, phone: ArabPhone) => void
  /** ISO code of the country to start with. */
  defaultCountry?: string
  /** ISO codes to offer. All 22 Arab League countries when left out. */
  countries?: readonly string[]
  labels?: Partial<PhoneInputLabels>
}

type State = { country: ArabCountry; typed: string }

function stateOf(
  text: string,
  country: ArabCountry,
  offered: readonly ArabCountry[]
): State {
  const typed = toLatinDigits(text).replace(/[^0-9+]/g, "")
  const phone = readArabPhone(typed, country, offered)
  return {
    country: phone.country,
    typed: phone.withCode ? phone.national : typed,
  }
}

const shown = ({ typed, country }: State) =>
  /^(\+|00)/.test(typed) ? typed : spacePhone(typed, country)

function PhoneInput({
  locale = "en",
  value,
  defaultValue,
  onValueChange,
  defaultCountry = "EG",
  countries,
  labels,
  name,
  disabled,
  className,
  onBlur,
  ref,
  "aria-invalid": ariaInvalid,
  "aria-describedby": describedBy,
  ...props
}: PhoneInputProps) {
  const words = { ...LABELS[locale], ...labels }
  const hintId = React.useId()
  const input = React.useRef<HTMLInputElement>(null)
  const caret = React.useRef<number | null>(null)

  const offered = React.useMemo(() => {
    const list = countries
      ? ARAB_COUNTRIES.filter((country) => countries.includes(country.code))
      : ARAB_COUNTRIES
    return [...list].sort((a, b) =>
      a.name[locale].localeCompare(b.name[locale], locale)
    )
  }, [countries, locale])

  const [state, setState] = React.useState<State>(() =>
    stateOf(
      value ?? defaultValue ?? "",
      arabCountry(defaultCountry, offered),
      offered
    )
  )
  const [left, setLeft] = React.useState(false)
  const phone = readArabPhone(state.typed, state.country, offered)

  // Follow a value that was changed from outside, and only then: while a
  // number is half typed the value is empty, and that must not clear the field.
  const [seen, setSeen] = React.useState(value)
  if (value !== undefined && value !== seen) {
    setSeen(value)
    if (value !== phone.e164) setState(stateOf(value, state.country, offered))
  }

  // Spaces move while typing, so put the caret back after the same digit.
  React.useLayoutEffect(() => {
    const field = input.current
    if (!field || caret.current === null) return
    let at = 0
    let digits = caret.current
    while (at < field.value.length && digits > 0) {
      if (field.value[at] !== " ") digits--
      at++
    }
    field.setSelectionRange(at, at)
    caret.current = null
  })

  function change(next: State) {
    setState(next)
    const read = readArabPhone(next.typed, next.country, offered)
    onValueChange?.(read.e164, read)
  }

  const complaint =
    left && phone.problem && phone.problem !== "empty"
      ? words.problem(phone)
      : ""
  const invalid = ariaInvalid ?? (complaint ? true : undefined)

  return (
    <div data-slot="phone-input" className={cn("grid w-full gap-1.5", className)}>
      {/* A phone number reads from left to right in every language. */}
      <div
        dir="ltr"
        className={cn(
          "flex h-10 w-full items-stretch overflow-hidden rounded-md border border-input bg-background text-base transition-[color,box-shadow] md:text-sm dark:bg-input/30",
          "has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50",
          "has-[select:focus-visible]:border-ring has-[select:focus-visible]:ring-3 has-[select:focus-visible]:ring-ring/50",
          invalid &&
            "border-destructive ring-3 ring-destructive/20 dark:ring-destructive/40",
          disabled && "cursor-not-allowed opacity-50"
        )}
      >
        <div className="relative flex shrink-0 items-center gap-1.5 border-e border-input bg-muted/60 ps-3 pe-2 tabular-nums has-[select:focus-visible]:bg-muted has-[select:enabled:hover]:bg-muted">
          <span aria-hidden="true" className="font-medium">
            {state.country.code}
          </span>
          <span aria-hidden="true" className="text-muted-foreground">
            +{state.country.dial}
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            className="size-3.5 text-muted-foreground"
          />
          {/* The real control lies on top: phones open their own country wheel. */}
          <select
            aria-label={words.country}
            disabled={disabled}
            value={state.country.code}
            onChange={(event) =>
              change({
                ...state,
                country: arabCountry(event.target.value, offered),
              })
            }
            className="absolute inset-0 w-full cursor-pointer appearance-none text-sm opacity-0 disabled:cursor-not-allowed"
          >
            {offered.map((country) => (
              <option
                key={country.code}
                value={country.code}
                className="bg-[Canvas] text-[CanvasText]"
              >
                {`${country.name[locale]} (\u200E+${country.dial})`}
              </option>
            ))}
          </select>
        </div>
        <input
          {...props}
          ref={(node) => {
            input.current = node
            if (typeof ref === "function") ref(node)
            else if (ref) ref.current = node
          }}
          type="tel"
          inputMode="tel"
          autoComplete={props.autoComplete ?? "tel"}
          disabled={disabled}
          placeholder={
            props.placeholder ??
            spacePhone(state.country.example, state.country)
          }
          value={shown(state)}
          aria-invalid={invalid}
          aria-describedby={
            [describedBy, complaint && hintId].filter(Boolean).join(" ") ||
            undefined
          }
          onChange={(event) => {
            const { value: text, selectionStart } = event.target
            const before = toLatinDigits(
              text.slice(0, selectionStart ?? text.length)
            ).replace(/[^0-9+]/g, "")
            const next = stateOf(text, state.country, offered)
            caret.current =
              text.length === selectionStart
                ? next.typed.length
                : before.length
            change(next)
          }}
          onBlur={(event) => {
            setLeft(true)
            onBlur?.(event)
          }}
          className="w-full min-w-0 bg-transparent px-3 tabular-nums outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
        />
        {name ? (
          <input type="hidden" name={name} value={phone.e164} disabled={disabled} />
        ) : null}
      </div>
      <p
        id={hintId}
        aria-live="polite"
        className="text-sm text-destructive empty:sr-only"
      >
        {complaint}
      </p>
    </div>
  )
}

export { PhoneInput, type PhoneInputProps, type PhoneInputLabels }
