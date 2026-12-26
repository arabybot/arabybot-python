"use client"

import * as React from "react"
import { ChevronDownIcon } from "lucide-react"

import {
  ARAB_COUNTRIES,
  arabCountry,
  readArabPhone,
  spacePhone,
  type ArabCountry,
  type ArabPhone,
} from "@/lib/arab-phone"
import { pluralOf, toLatinDigits, type Locale } from "@/lib/arabic-text"
import { cn } from "@/lib/utils"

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
