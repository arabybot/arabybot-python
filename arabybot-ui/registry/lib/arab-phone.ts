import { toLatinDigits, type Locale } from "@/lib/arabic-text"

export type ArabCountry = {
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
export const ARAB_COUNTRIES: readonly ArabCountry[] = [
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

export type PhoneProblem =
  | "empty"
  | "country" // the calling code is not one of the countries offered
  | "short"
  | "long"
  | "prefix" // the right length, but not how mobile numbers there begin

export type ArabPhone = {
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

export function arabCountry(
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
export function readArabPhone(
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
export function spacePhone(digits: string, country: ArabCountry): string {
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

/** "+20 10 0123 4567", for showing a stored number. Put it in a <bdi dir="ltr">. */
export function showPhone(e164: string): string {
  const phone = readArabPhone(e164.startsWith("+") ? e164 : `+${e164}`)
  return phone.e164
    ? `+${phone.country.dial} ${spacePhone(phone.national, phone.country)}`
    : e164
}
