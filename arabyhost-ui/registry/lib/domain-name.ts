export type Locale = "ar" | "en" | "fr"

export type DomainProblem =
  | "empty"
  | "characters" // a sign that no domain may have
  | "hyphen" // starts or ends with one
  | "mixed" // Arabic and Latin letters in one name
  | "long" // over 63 characters once it is encoded

export type DomainName = {
  /** The name before the extension, as people read it: "متجر-الورد". */
  label: string
  /** The extension that was typed, without its dot, or an empty string. */
  tld: string
  /** The label as DNS stores it: "xn--..." for Arabic, the same for Latin. */
  ascii: string
  /** True when the two differ. */
  idn: boolean
  problem: DomainProblem | null
}

const ARABIC = /[\u0620-\u064A\u066E-\u06D3\u06FA-\u06FF]/
const LATIN = /[a-z\u00DF-\u024F]/i
const ARABIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g

/**
 * Reads what a visitor typed into a search box: a bare name, a name with its
 * extension, or a whole address. Spaces become hyphens, and the vowel marks and
 * the stretched line of Arabic writing are dropped, because no domain has them.
 */
export function readDomain(
  text: string,
  tlds: readonly string[] = []
): DomainName {
  const host = text
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
    .replace(/[/?#].*$/, "")
    .replace(/^www\./, "")
    .replace(/[\u064B-\u0655\u0670\u0640]/g, "")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/[\u3002\uFF0E]/g, ".")
    .replace(/\.+$/, "")

  const known = tlds
    .map((tld) => tld.replace(/^\./, "").toLowerCase())
    .sort((a, b) => b.length - a.length)
    .find((tld) => host.endsWith(`.${tld}`))
  const dot = host.lastIndexOf(".")
  const tld = known ?? (dot > 0 ? host.slice(dot + 1).trim() : "")
  const before = tld ? host.slice(0, host.length - tld.length - 1) : host
  let label = before
    .slice(before.lastIndexOf(".") + 1)
    .trim()
    .replace(/[\s_]+/g, "-")
  if (label.startsWith("xn--")) label = decodeLabel(label)
  if (!ARABIC.test(label)) {
    label = label.replace(ARABIC_DIGITS, (digit) =>
      String(digit.charCodeAt(0) & 0xf)
    )
  }

  const problem = problemOf(label)
  const ascii = problem ? label : encodeLabel(label)
  return {
    label,
    tld,
    ascii,
    idn: ascii !== label,
    problem: problem ?? (ascii.length > 63 ? "long" : null),
  }
}

function problemOf(label: string): DomainProblem | null {
  if (!label) return "empty"
  if (!/^[\p{L}\p{M}\p{N}-]+$/u.test(label)) return "characters"
  if (label.startsWith("-") || label.endsWith("-")) return "hyphen"
  if (ARABIC.test(label) && LATIN.test(label)) return "mixed"
  return encodeLabel(label) ? null : "characters"
}

/** "متجر.com" to "xn--....com", with the rules the browser itself uses. */
export function encodeDomain(domain: string): string {
  try {
    return new URL(`http://${domain}`).hostname
  } catch {
    return ""
  }
}

/** The same for a name without its extension. */
export function encodeLabel(label: string): string {
  return encodeDomain(`${label}.com`).replace(/\.com$/, "")
}

/** A whole name for people: "xn--....com" becomes "متجر.com". */
export function showDomain(domain: string): string {
  return domain
    .split(".")
    .map((part) => (/^xn--/i.test(part) ? decodeLabel(part) : part))
    .join(".")
}

/** Punycode back to letters (RFC 3492). Returns the input when it is damaged. */
export function decodeLabel(label: string): string {
  const input = label.slice(4).toLowerCase()
  const cut = input.lastIndexOf("-")
  const output = cut > 0 ? [...input.slice(0, cut)] : []
  let code = 128
  let bias = 72
  let index = 0

  for (let at = cut > 0 ? cut + 1 : 0; at < input.length; ) {
    const start = index
    for (let weight = 1, step = 36; ; step += 36) {
      if (at >= input.length) return label
      const char = input.charCodeAt(at++)
      const digit =
        char >= 97 && char <= 122
          ? char - 97
          : char >= 48 && char <= 57
            ? char - 22
            : -1
      if (digit < 0) return label
      index += digit * weight
      const threshold = Math.min(26, Math.max(1, step - bias))
      if (digit < threshold) break
      weight *= 36 - threshold
    }
    const size = output.length + 1
    let delta = index - start
    delta = start === 0 ? Math.floor(delta / 700) : delta >> 1
    delta += Math.floor(delta / size)
    let round = 0
    while (delta > 455) {
      delta = Math.floor(delta / 35)
      round += 36
    }
    bias = round + Math.floor((36 * delta) / (delta + 38))
    code += Math.floor(index / size)
    index %= size
    if (code > 0x10ffff) return label
    output.splice(index++, 0, String.fromCodePoint(code))
  }
  return output.join("")
}
