export type Locale = "ar" | "en" | "fr"

const ARABIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g
const FIRST_STRONG = /[A-Za-z\u00C0-\u02B8\u0370-\u058F]|([\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC])/

/** Arabic (٠١٢) and Persian (۰۱۲) digits become 012. Everything else stays. */
export function toLatinDigits(text: string): string {
  return text.replace(ARABIC_DIGITS, (digit) =>
    String(digit.charCodeAt(0) & 0xf)
  )
}

/** 012 becomes ٠١٢. */
export function toArabicDigits(text: string): string {
  return text.replace(/[0-9]/g, (digit) =>
    String.fromCharCode(0x0660 + Number(digit))
  )
}

/** The digits of a text and nothing else, always as 0-9. */
export function digitsOnly(text: string): string {
  return toLatinDigits(text).replace(/[^0-9]/g, "")
}

/** The direction of a text by its first letter, or the fallback when it has none. */
export function textDirection(
  text: string,
  fallback: "ltr" | "rtl" = "ltr"
): "ltr" | "rtl" {
  const match = FIRST_STRONG.exec(text)
  if (!match) return fallback
  return match[1] ? "rtl" : "ltr"
}

/** The plural form a language uses for a number: Arabic has six. */
export function pluralOf(
  locale: Locale,
  count: number,
  forms: Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }
): string {
  const form = forms[new Intl.PluralRules(locale).select(count)] ?? forms.other
  return form.replace("{n}", String(count))
}
