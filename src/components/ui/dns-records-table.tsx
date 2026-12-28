"use client"

import { CheckIcon, CopyIcon } from "lucide-react"
import * as React from "react"
import { cn } from "@/lib/utils"

type Locale = "ar" | "en" | "fr"

/** A whole name for people: "xn--....com" becomes "متجر.com". */
function showDomain(domain: string): string {
  return domain
    .split(".")
    .map((part) => (/^xn--/i.test(part) ? decodeLabel(part) : part))
    .join(".")
}

/** Punycode back to letters (RFC 3492). Returns the input when it is damaged. */
function decodeLabel(label: string): string {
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

const CopyButtonLabels: Record<Locale, { copy: string; copied: string; failed: string }> = {
  en: { copy: "Copy", copied: "Copied", failed: "Not copied" },
  ar: { copy: "نسخ", copied: "نُسخ", failed: "لم يُنسخ" },
  fr: { copy: "Copier", copied: "Copié", failed: "Non copié" },
}

type CopyButtonProps = Omit<React.ComponentProps<"button">, "value"> & {
  /** What to copy, or a function that makes it when the button is pressed. */
  value: string | (() => string)
  /** What is copied, for screen readers: "Copy the value of www". */
  label?: string
  locale?: Locale
}

/** An icon alone, or an icon with the words you put inside it. */
function CopyButton({
  value,
  label,
  locale = "en",
  className,
  children,
  onClick,
  ...props
}: CopyButtonProps) {
  const words = CopyButtonLabels[locale]
  const [state, setState] = React.useState<"idle" | "copied" | "failed">("idle")

  React.useEffect(() => {
    if (state === "idle") return
    const timer = setTimeout(() => setState("idle"), 1600)
    return () => clearTimeout(timer)
  }, [state])

  const Icon = state === "copied" ? CheckIcon : CopyIcon

  return (
    <button
      type="button"
      {...props}
      data-slot="copy-button"
      aria-label={children ? undefined : (label ?? words.copy)}
      onClick={async (event) => {
        onClick?.(event)
        try {
          await navigator.clipboard.writeText(
            typeof value === "function" ? value() : value
          )
          setState("copied")
        } catch {
          setState("failed")
        }
      }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
        children ? "h-8 border border-input px-2.5" : "size-8",
        className
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "size-4",
          state === "copied" && "text-emerald-700 dark:text-emerald-400"
        )}
      />
      {children}
      <span role="status" className="sr-only">
        {state === "idle" ? "" : words[state]}
      </span>
    </button>
  )
}

{ CopyButton, type CopyButtonProps }

type DnsRecord = {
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
function recordPurpose(record: DnsRecord): string | null {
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
function toZoneLine(record: DnsRecord): string {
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
function toZoneFile(records: readonly DnsRecord[], domain?: string) {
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

type DnsRecordsTableLabels = {
  caption: string
  type: string
  name: string
  value: string
  ttl: string
  copy: string
  copyValue: (name: string) => string
  copyZone: string
  all: string
  filter: string
  more: string
  less: string
  empty: string
}

const LABELS: Record<Locale, DnsRecordsTableLabels> = {
  en: {
    caption: "DNS records",
    type: "Type",
    name: "Name",
    value: "Value",
    ttl: "TTL",
    copy: "Copy",
    copyValue: (name) => `Copy the value of ${name}`,
    copyZone: "Copy as zone file",
    all: "All",
    filter: "Show records of type",
    more: "Show all",
    less: "Show less",
    empty: "No records yet.",
  },
  ar: {
    caption: "سجلات DNS",
    type: "النوع",
    name: "الاسم",
    value: "القيمة",
    ttl: "TTL",
    copy: "نسخ",
    copyValue: (name) => `نسخ قيمة ${name}`,
    copyZone: "نسخ كملف Zone",
    all: "الكل",
    filter: "عرض السجلات من نوع",
    more: "عرض الكل",
    less: "عرض أقل",
    empty: "لا توجد سجلات بعد.",
  },
  fr: {
    caption: "Enregistrements DNS",
    type: "Type",
    name: "Nom",
    value: "Valeur",
    ttl: "TTL",
    copy: "Copier",
    copyValue: (name) => `Copier la valeur de ${name}`,
    copyZone: "Copier en fichier de zone",
    all: "Tous",
    filter: "Afficher les enregistrements de type",
    more: "Tout afficher",
    less: "Réduire",
    empty: "Aucun enregistrement pour l’instant.",
  },
}

// One colour for each job: where the site is, where the mail goes, what proves
// something, and who is in charge.
const TINT: Record<string, string> = {
  A: "address",
  AAAA: "address",
  CNAME: "address",
  ALIAS: "address",
  MX: "mail",
  TXT: "proof",
  CAA: "proof",
  TLSA: "proof",
  DS: "proof",
}

const TINTS = {
  address:
    "bg-teal-100 text-teal-900 dark:bg-teal-400/15 dark:text-teal-200",
  mail: "bg-amber-100 text-amber-950 dark:bg-amber-400/15 dark:text-amber-200",
  proof: "bg-sky-100 text-sky-950 dark:bg-sky-400/15 dark:text-sky-200",
  other: "bg-muted text-foreground",
} as const

type DnsRecordsTableProps = Omit<React.ComponentProps<"div">, "children"> & {
  records: readonly DnsRecord[]
  /** The domain they belong to. Used in the caption and in the zone file. */
  domain?: string
  /** Buttons that show one type at a time. On when there are over six records. */
  filter?: boolean
  locale?: Locale
  labels?: Partial<DnsRecordsTableLabels>
}

function DnsRecordsTable({
  records,
  domain,
  filter = records.length > 6,
  locale = "en",
  labels,
  className,
  ...props
}: DnsRecordsTableProps) {
  const words = { ...LABELS[locale], ...labels }
  const [type, setType] = React.useState<string | null>(null)
  const types = [...new Set(records.map((one) => one.type.toUpperCase()))]
  const chosen = type && types.includes(type) ? type : null
  const visible = chosen
    ? records.filter((one) => one.type.toUpperCase() === chosen)
    : records

  return (
    <div
      {...props}
      data-slot="dns-records-table"
      className={cn("@container w-full text-sm", className)}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {filter && types.length > 1 ? (
          <div
            role="group"
            aria-label={words.filter}
            className="flex flex-wrap gap-1"
          >
            {[null, ...types].map((one) => (
              <button
                key={one ?? "all"}
                type="button"
                aria-pressed={chosen === one}
                onClick={() => setType(one)}
                className="h-8 rounded-md px-2.5 font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-muted aria-pressed:text-foreground"
              >
                {one ?? words.all}
              </button>
            ))}
          </div>
        ) : (
          <span className="font-medium">
            {words.caption}
            {domain ? (
              <>
                {" "}
                <bdi dir="ltr" className="font-normal text-muted-foreground">
                  {showDomain(domain)}
                </bdi>
              </>
            ) : null}
          </span>
        )}
        <CopyButton locale={locale} value={() => toZoneFile(visible, domain)}>
          {words.copyZone}
        </CopyButton>
      </div>

      {/* Records are read from left to right wherever the page is. The roles
          are written out because narrow screens lay the rows out as cards,
          and a table that is not displayed as one loses them. */}
      <table
        dir="ltr"
        role="table"
        className="w-full border-collapse text-start"
      >
        <caption className="sr-only">
          {words.caption} {domain ? showDomain(domain) : null}
        </caption>
        <thead role="rowgroup" className="sr-only @2xl:not-sr-only">
          <tr role="row" className="border-b text-muted-foreground">
            <Head className="w-20">{words.type}</Head>
            <Head className="w-44">{words.name}</Head>
            <Head>{words.value}</Head>
            <Head className="w-16 text-end">{words.ttl}</Head>
            <Head className="w-12">
              <span className="sr-only">{words.copy}</span>
            </Head>
          </tr>
        </thead>
        <tbody role="rowgroup" className="border-t @2xl:border-t-0">
          {visible.map((record, index) => (
            <RecordRow
              key={record.id ?? `${record.type} ${record.name} ${index}`}
              record={record}
              words={words}
              locale={locale}
            />
          ))}
        </tbody>
      </table>
      {records.length === 0 ? (
        <p className="border-b py-6 text-center text-muted-foreground">
          {words.empty}
        </p>
      ) : null}
    </div>
  )
}

function Head({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      scope="col"
      role="columnheader"
      className={cn("h-9 pe-4 text-start align-middle font-medium last:pe-0", className)}
      {...props}
    />
  )
}

function RecordRow({
  record,
  words,
  locale,
}: {
  record: DnsRecord
  words: DnsRecordsTableLabels
  locale: Locale
}) {
  const [open, setOpen] = React.useState(false)
  const type = record.type.toUpperCase()
  const purpose = recordPurpose(record)
  const long = record.value.length > 90
  const tint = TINTS[(TINT[type] as keyof typeof TINTS) ?? "other"]

  return (
    <tr
      role="row"
      className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 border-b py-2.5 @2xl:table-row @2xl:py-0"
    >
      <Cell>
        <span
          className={cn(
            "inline-flex h-6 min-w-12 items-center justify-center rounded-sm px-1.5 font-mono text-xs font-semibold",
            tint
          )}
        >
          {type}
        </span>
      </Cell>
      <Cell className="min-w-0 font-medium break-all">
        {record.name || "@"}
        {purpose ? (
          <span className="ms-2 text-xs font-normal whitespace-nowrap text-muted-foreground">
            {purpose}
          </span>
        ) : null}
      </Cell>
      <Cell className="order-last col-span-3 pt-1.5 font-mono text-[0.8125rem] leading-relaxed break-all @2xl:order-none @2xl:pt-3">
        {record.priority !== undefined ? (
          <span className="me-2 text-muted-foreground">{record.priority}</span>
        ) : null}
        <span className={cn(long && !open && "line-clamp-2")}>
          {record.value}
        </span>
        {long ? (
          <button
            type="button"
            dir="auto"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="mt-1 rounded-sm font-sans text-xs font-medium text-foreground underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {open ? words.less : words.more}
          </button>
        ) : null}
      </Cell>
      <Cell className="order-last col-span-3 pt-1 text-xs text-muted-foreground tabular-nums empty:hidden @2xl:order-none @2xl:text-end @2xl:text-sm @2xl:empty:table-cell">
        {record.ttl === undefined ? null : (
          <>
            <span className="@2xl:hidden">{words.ttl} </span>
            {record.ttl}
          </>
        )}
      </Cell>
      <Cell className="@2xl:py-1.5 @2xl:pe-0 @2xl:text-end">
        <CopyButton
          locale={locale}
          value={record.value}
          label={words.copyValue(`${type} ${record.name || "@"}`)}
        />
      </Cell>
    </tr>
  )
}

function Cell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      role="cell"
      className={cn("@2xl:py-3 @2xl:pe-4 @2xl:align-top", className)}
      {...props}
    />
  )
}

export {
  DnsRecordsTable,
  type DnsRecord,
  type DnsRecordsTableLabels,
  type DnsRecordsTableProps,
}
