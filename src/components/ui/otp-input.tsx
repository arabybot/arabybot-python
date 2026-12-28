"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

const ARABIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g

/** Arabic (٠١٢) and Persian (۰۱۲) digits become 012. Everything else stays. */
function toLatinDigits(text: string): string {
  return text.replace(ARABIC_DIGITS, (digit) =>
    String(digit.charCodeAt(0) & 0xf)
  )
}

/** 012 becomes ٠١٢. */
function toArabicDigits(text: string): string {
  return text.replace(/[0-9]/g, (digit) =>
    String.fromCharCode(0x0660 + Number(digit))
  )
}

/** The digits of a text and nothing else, always as 0-9. */
function digitsOnly(text: string): string {
  return toLatinDigits(text).replace(/[^0-9]/g, "")
}

/**
 * Finds the code in whatever was pasted: "482913", "482-913", "٤٨٢٩١٣", or the
 * whole message around it, even when the message holds other numbers.
 */
function readCode(text: string, length: number): string {
  const latin = toLatinDigits(text)
  const whole = new RegExp(`(?<![0-9])[0-9]{${length}}(?![0-9])`)
  const found = whole.exec(latin) ?? whole.exec(latin.replace(/[\s-]/g, ""))
  return found ? found[0] : digitsOnly(latin).slice(0, length)
}

type OtpInputProps = Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "dir" | "maxLength"
> & {
  /** How many digits the code has. */
  length?: number
  value?: string
  defaultValue?: string
  /** Gets 0-9, also when Arabic digits were typed. */
  onValueChange?: (code: string) => void
  /** Runs once when the last digit arrives, typed or pasted. */
  onComplete?: (code: string) => void
  /** How the digits look: 123 or ١٢٣. The value stays 0-9. */
  digits?: "latn" | "arab"
  /** Where to leave a wider gap, as in [3, 3] for "123 456". */
  groups?: readonly number[]
}

function OtpInput({
  length = 6,
  value,
  defaultValue = "",
  onValueChange,
  onComplete,
  digits = "latn",
  groups,
  className,
  disabled,
  onFocus,
  onBlur,
  "aria-invalid": invalid,
  ...props
}: OtpInputProps) {
  const [inner, setInner] = React.useState(() => readCode(defaultValue, length))
  const [focused, setFocused] = React.useState(false)
  const code = value === undefined ? inner : readCode(value, length)

  function change(next: string) {
    if (next === code) return
    setInner(next)
    onValueChange?.(next)
    if (next.length === length) onComplete?.(next)
  }

  const ends = new Set<number>()
  groups?.reduce((sum, size) => {
    ends.add(sum + size - 1)
    return sum + size
  }, 0)

  return (
    // The first digit is on the left in Arabic too, so the boxes never flip.
    <div
      data-slot="otp-input"
      dir="ltr"
      className={cn(
        "relative inline-flex w-fit gap-1.5 sm:gap-2",
        disabled && "opacity-50",
        className
      )}
    >
      {Array.from({ length }, (_, index) => {
        const digit = code[index] ?? ""
        const here =
          focused &&
          (index === code.length ||
            (code.length === length && index === length - 1))
        return (
          <span
            key={index}
            aria-hidden="true"
            data-active={here || undefined}
            data-filled={digit ? true : undefined}
            className={cn(
              "flex h-12 w-10 items-center justify-center rounded-md border border-input bg-background text-xl font-medium tabular-nums transition-[border-color,box-shadow] dark:bg-input/30",
              "data-filled:border-foreground/40",
              "data-active:border-ring data-active:ring-3 data-active:ring-ring/50",
              invalid &&
                "border-destructive data-active:border-destructive data-active:ring-destructive/20 data-filled:border-destructive dark:data-active:ring-destructive/40",
              ends.has(index) && index < length - 1 && "me-2 sm:me-3"
            )}
          >
            {digit ? (
              digits === "arab" ? (
                toArabicDigits(digit)
              ) : (
                digit
              )
            ) : here ? (
              <span className="h-5 w-px animate-pulse bg-foreground motion-reduce:animate-none" />
            ) : null}
          </span>
        )
      })}
      {/* One real field above the boxes: the phone can fill it from the message,
          and a screen reader meets one field instead of six. */}
      <input
        {...props}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        disabled={disabled}
        value={code}
        aria-invalid={invalid}
        onChange={(event) => {
          const text = event.target.value
          change(
            text.length > code.length + 1
              ? readCode(text, length)
              : digitsOnly(text).slice(0, length)
          )
        }}
        onPaste={(event) => {
          event.preventDefault()
          change(readCode(event.clipboardData.getData("text"), length))
        }}
        onFocus={(event) => {
          setFocused(true)
          // A full code is replaced by typing over it, as in any field.
          event.target.select()
          onFocus?.(event)
        }}
        onBlur={(event) => {
          setFocused(false)
          onBlur?.(event)
        }}
        className="absolute inset-0 size-full cursor-text bg-transparent text-base opacity-0 disabled:cursor-not-allowed"
      />
    </div>
  )
}

export { OtpInput, readCode, type OtpInputProps }
