import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js"

/**
 * The number as WhatsApp wants it: country code first, digits only. A number typed the local way, such as
 * 0100 123 4567, is read with the country of the address. Gives null when it is not a complete phone number.
 * Only the length is checked: countries open new ranges, and a customer with a new number should get the message.
 */
export function whatsappNumber(value: unknown, country?: string | null): string | null {
  const typed = typeof value === "string" ? value.trim() : ""
  if (!typed) return null

  const home = country ? (country.toUpperCase() as CountryCode) : undefined
  const abroad = typed.replace(/^(?:00|٠٠|۰۰)/, "+")
  // Without a country, digits alone can only be a number that already begins with its country code.
  const parsed =
    parsePhoneNumberFromString(abroad, home) ??
    (home ? undefined : parsePhoneNumberFromString(`+${abroad}`))
  return parsed?.isPossible() ? parsed.number.slice(1) : null
}
