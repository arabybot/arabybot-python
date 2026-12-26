export type DnsRecord = {
  id?: string
  /** A, AAAA, CNAME, MX, TXT, NS, SRV, CAA ... */
  type: string
  /** "@" for the domain itself, or the part before it: "www", "_dmarc". */
  name: string
  value: string
  ttl?: number
  /** For MX and SRV. */
  priority?: number
}

/** What a TXT record is there for, when its text says so. */
export function recordPurpose(record: DnsRecord): string | null {
  if (record.type.toUpperCase() !== "TXT") return null
  const value = record.value.replace(/^"/, "")
  if (/^v=spf1\b/i.test(value)) return "SPF"
  if (/^v=DKIM1\b/i.test(value) || /(^|\.)_domainkey(\.|$)/i.test(record.name))
    return "DKIM"
  if (/^v=DMARC1\b/i.test(value)) return "DMARC"
  return null
}

// These name another host. Without the dot at the end a zone file would add the
// domain to them again.
const HOSTS = new Set(["CNAME", "MX", "NS", "PTR", "SRV", "DNAME"])

/** One line of a BIND zone file. */
export function toZoneLine(record: DnsRecord): string {
  const type = record.type.toUpperCase()
  let value = record.value
  if (type === "TXT") value = quote(value)
  else if (HOSTS.has(type) && /\.[^.]+$/.test(value)) value += "."

  return [
    record.name || "@",
    record.ttl ?? "",
    "IN",
    type,
    record.priority ?? "",
    value,
  ]
    .filter((part) => part !== "")
    .join("\t")
}

/** All of them, ready to be imported at another DNS host. */
export function toZoneFile(records: readonly DnsRecord[], domain?: string) {
  const lines = records.map(toZoneLine)
  if (domain) lines.unshift(`$ORIGIN ${domain}.`)
  return lines.join("\n") + "\n"
}

/** Quoted, and cut into strings of 255 bytes: the longest one DNS can hold. */
function quote(text: string): string {
  if (/^"[\s\S]*"$/.test(text)) return text
  const pieces: string[] = []
  let piece = ""
  let size = 0
  for (const char of text) {
    const bytes = new TextEncoder().encode(char).length
    if (size + bytes > 255) {
      pieces.push(piece)
      piece = ""
      size = 0
    }
    piece += char
    size += bytes
  }
  pieces.push(piece)
  return pieces
    .map((part) => `"${part.replace(/([\\"])/g, "\\$1")}"`)
    .join(" ")
}
