"use client"

import * as React from "react"

import { CopyButton } from "@/components/ui/copy-button"
import { recordPurpose, toZoneFile, type DnsRecord } from "@/lib/dns-zone"
import { showDomain, type Locale } from "@/lib/domain-name"
import { cn } from "@/lib/utils"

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
