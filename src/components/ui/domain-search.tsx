"use client"

import { LoaderCircleIcon, SearchIcon } from "lucide-react"
import * as React from "react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type Locale = "ar" | "en" | "fr"

type DomainProblem =
  | "empty"
  | "characters" // a sign that no domain may have
  | "hyphen" // starts or ends with one
  | "mixed" // Arabic and Latin letters in one name
  | "long" // over 63 characters once it is encoded

type DomainName = {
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
function readDomain(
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
function encodeDomain(domain: string): string {
  try {
    return new URL(`http://${domain}`).hostname
  } catch {
    return ""
  }
}

/** The same for a name without its extension. */
function encodeLabel(label: string): string {
  return encodeDomain(`${label}.com`).replace(/\.com$/, "")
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

type DomainResult = {
  /** The name that was asked for, as it was given to your function. */
  domain: string
  status: "available" | "taken" | "unknown"
  /** As it should be read: "799 EGP". */
  price?: string
  /** A few words of your own: "First year", "Premium name". */
  note?: string
}

type DomainSearchLabels = {
  field: string
  placeholder: string
  search: string
  checking: string
  status: Record<DomainResult["status"], string>
  choose: string
  results: string
  encoded: string
  failed: string
  problem: Record<DomainProblem, string>
}

const LABELS: Record<Locale, DomainSearchLabels> = {
  en: {
    field: "Domain name",
    placeholder: "yourname or yourname.com",
    search: "Search",
    checking: "Checking",
    status: { available: "Available", taken: "Taken", unknown: "Not known" },
    choose: "Choose",
    results: "Results",
    encoded: "In DNS and email it is written",
    failed: "The names could not be checked. Try again.",
    problem: {
      empty: "Type a name first.",
      characters: "A domain takes letters, digits and hyphens only.",
      hyphen: "A domain cannot start or end with a hyphen.",
      mixed: "Arabic and Latin letters cannot stand in one name.",
      long: "This name is too long for a domain.",
    },
  },
  ar: {
    field: "اسم الدومين",
    placeholder: "اكتب اسمًا بالعربية أو الإنجليزية",
    search: "بحث",
    checking: "جارٍ الفحص",
    status: { available: "متاح", taken: "محجوز", unknown: "غير معروف" },
    choose: "اختيار",
    results: "النتائج",
    encoded: "يُكتب في DNS والبريد هكذا",
    failed: "تعذّر فحص الأسماء. حاول مرة أخرى.",
    problem: {
      empty: "اكتب اسمًا أولًا.",
      characters: "لا يقبل الدومين إلا الحروف والأرقام والشرطة.",
      hyphen: "لا يبدأ الدومين بشرطة ولا ينتهي بها.",
      mixed: "لا تجتمع الحروف العربية واللاتينية في اسم واحد.",
      long: "هذا الاسم أطول من المسموح لدومين.",
    },
  },
  fr: {
    field: "Nom de domaine",
    placeholder: "votrenom ou votrenom.com",
    search: "Rechercher",
    checking: "Vérification",
    status: { available: "Disponible", taken: "Pris", unknown: "Inconnu" },
    choose: "Choisir",
    results: "Résultats",
    encoded: "Dans le DNS et les e-mails il s’écrit",
    failed: "Les noms n’ont pas pu être vérifiés. Réessayez.",
    problem: {
      empty: "Saisissez d’abord un nom.",
      characters: "Un domaine n’accepte que lettres, chiffres et tirets.",
      hyphen: "Un domaine ne commence ni ne finit par un tiret.",
      mixed: "L’arabe et le latin ne se mélangent pas dans un même nom.",
      long: "Ce nom est trop long pour un domaine.",
    },
  },
}

type DomainSearchProps = Omit<
  React.ComponentProps<"form">,
  "children" | "onSelect" | "onSubmit"
> & {
  /**
   * Your own check. Gets names as DNS writes them ("xn--....com"), and a signal
   * that is aborted when the visitor searches again. Ask your registrar, or
   * RDAP, from your server.
   */
  check: (domains: string[], signal: AbortSignal) => Promise<DomainResult[]>
  /** The extensions to offer, best first: ["com", "net", "com.eg"]. */
  tlds: readonly string[]
  onChoose?: (result: DomainResult) => void
  defaultValue?: string
  locale?: Locale
  labels?: Partial<DomainSearchLabels>
}

const RTL = /[\u0590-\u08FF]/

type Row = { shown: { label: string; tld: string }; result: DomainResult | null }

function DomainSearch({
  check,
  tlds,
  onChoose,
  defaultValue = "",
  locale = "en",
  labels,
  className,
  ...props
}: DomainSearchProps) {
  const words = { ...LABELS[locale], ...labels }
  const id = React.useId()
  const [text, setText] = React.useState(defaultValue)
  const [asked, setAsked] = React.useState(false)
  const [rows, setRows] = React.useState<Row[]>([])
  const [busy, setBusy] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const running = React.useRef<AbortController | null>(null)

  React.useEffect(() => () => running.current?.abort(), [])

  const name = readDomain(text, tlds)
  const problem = name.problem
  const complaint = problem && (asked || problem !== "empty") ? problem : null

  async function search(event: React.FormEvent) {
    event.preventDefault()
    setAsked(true)
    if (problem) {
      setRows([])
      return
    }
    running.current?.abort()
    const controller = new AbortController()
    running.current = controller

    const wanted = namesToAsk(name, tlds)
    setRows(wanted.map(({ shown }) => ({ shown, result: null })))
    setBusy(true)
    setFailed(false)
    try {
      const results = await check(
        wanted.map((one) => one.domain),
        controller.signal
      )
      if (controller.signal.aborted) return
      const found = new Map(
        results.map((one) => [encodeDomain(one.domain) || one.domain, one])
      )
      setRows(
        wanted.map(({ domain, shown }) => ({
          shown,
          result: found.get(domain) ?? { domain, status: "unknown" },
        }))
      )
    } catch {
      if (controller.signal.aborted) return
      setRows([])
      setFailed(true)
    }
    setBusy(false)
  }

  return (
    <form
      role="search"
      aria-label={words.search}
      {...props}
      data-slot="domain-search"
      noValidate
      onSubmit={search}
      className={cn("@container grid w-full gap-3 text-sm", className)}
    >
      <div className="grid gap-2">
        <label htmlFor={`${id}-name`} className="font-medium">
          {words.field}
        </label>
        <div
          className={cn(
            "flex h-12 items-center gap-1.5 rounded-lg border border-input bg-background pe-1.5 transition-[border-color,box-shadow] dark:bg-input/30",
            "has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50",
            complaint && "border-destructive"
          )}
        >
          <SearchIcon
            aria-hidden="true"
            className="ms-3.5 size-4 shrink-0 text-muted-foreground"
          />
          <input
            id={`${id}-name`}
            // The field turns to the letters of the name, not of the page.
            dir={text ? (RTL.test(text) ? "rtl" : "ltr") : undefined}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={words.placeholder}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            aria-invalid={complaint ? true : undefined}
            aria-describedby={`${id}-about`}
            className="h-full w-full min-w-0 bg-transparent px-1.5 text-base outline-none placeholder:text-muted-foreground"
          />
          <button type="submit" className={cn(buttonVariants(), "h-9 px-4")}>
            {words.search}
          </button>
        </div>
        <p
          id={`${id}-about`}
          aria-live="polite"
          className={cn(
            "min-h-5 text-muted-foreground",
            complaint && "text-destructive"
          )}
        >
          {complaint ? (
            words.problem[complaint]
          ) : name.idn ? (
            <>
              {words.encoded}{" "}
              <bdi
                dir="ltr"
                className="font-mono text-[0.93em] break-all text-foreground"
              >
                {`${name.ascii}.${name.tld || tlds[0]}`}
              </bdi>
            </>
          ) : null}
        </p>
      </div>

      <div aria-live="polite" aria-busy={busy}>
        {failed ? <p className="text-destructive">{words.failed}</p> : null}
        {rows.length > 0 ? (
          <ul
            aria-label={words.results}
            className="divide-y divide-border border-y"
          >
            {rows.map((row) => (
              <ResultRow
                key={`${row.shown.label}.${row.shown.tld}`}
                row={row}
                words={words}
                onChoose={onChoose}
              />
            ))}
          </ul>
        ) : null}
      </div>
    </form>
  )
}

/** The typed extension first, then the others that are offered. */
function namesToAsk(name: DomainName, tlds: readonly string[]) {
  const all = [name.tld, ...tlds]
    .map((tld) => tld.replace(/^\./, "").toLowerCase())
    .filter(Boolean)
  return [...new Set(all)].map((tld) => ({
    domain: encodeDomain(`${name.label}.${tld}`),
    shown: { label: name.label, tld },
  }))
}

function ResultRow({
  row: { shown, result },
  words,
  onChoose,
}: {
  row: Row
  words: DomainSearchLabels
  onChoose?: (result: DomainResult) => void
}) {
  const free = result?.status === "available"
  return (
    <li
      data-status={result?.status ?? "checking"}
      className="grid min-h-14 grid-cols-[1fr_auto] items-center gap-x-4 gap-y-0.5 py-2.5 @md:grid-cols-[1fr_auto_auto]"
    >
      {/* The row follows the page. The name inside it always has its extension
          at the right, as in an address bar. */}
      <span
        className={cn(
          "min-w-0 text-base break-all",
          !free && "text-muted-foreground"
        )}
      >
        <bdi dir="ltr">
          <span className={cn(free && "font-medium")}>{shown.label}</span>
          <span className="text-muted-foreground">.{shown.tld}</span>
        </bdi>
      </span>

      {result === null ? (
        <span className="flex items-center gap-1.5 text-muted-foreground @md:col-span-2">
          <LoaderCircleIcon
            aria-hidden="true"
            className="size-4 animate-spin motion-reduce:animate-none"
          />
          {words.checking}
        </span>
      ) : (
        <>
          <span
            className={cn(
              "col-start-1 row-start-2 flex flex-wrap items-baseline gap-x-2 @md:col-start-2 @md:row-start-1 @md:justify-end",
              !(free && onChoose) && "@md:col-span-2"
            )}
          >
            <span
              className={cn(
                "font-medium",
                free
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-muted-foreground"
              )}
            >
              {words.status[result.status]}
            </span>
            {result.price && free ? <bdi>{result.price}</bdi> : null}
            {result.note ? (
              <span className="text-muted-foreground">{result.note}</span>
            ) : null}
          </span>
          {free && onChoose ? (
            <button
              type="button"
              onClick={() => onChoose(result)}
              aria-label={`${words.choose}: ${shown.label}.${shown.tld}`}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "col-start-2 row-span-2 row-start-1 @md:col-start-3 @md:row-span-1"
              )}
            >
              {words.choose}
            </button>
          ) : null}
        </>
      )}
    </li>
  )
}

export {
  DomainSearch,
  type DomainResult,
  type DomainSearchLabels,
  type DomainSearchProps,
}
