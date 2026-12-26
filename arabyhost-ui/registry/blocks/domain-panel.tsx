import * as React from "react"

import { DnsRecordsTable } from "@/components/ui/dns-records-table"
import { DomainExpiryBadge } from "@/components/ui/domain-expiry-badge"
import { UsageMeter, type UsageMeterProps } from "@/components/ui/usage-meter"
import { type DnsRecord } from "@/lib/dns-zone"
import { showDomain, type Locale } from "@/lib/domain-name"
import { cn } from "@/lib/utils"

type DomainPanelProps = Omit<React.ComponentProps<"section">, "children"> & {
  /** "example.com", or "xn--....com" for an Arabic name: it is shown in letters. */
  domain: string
  expiresAt: Date | string | number
  autoRenew?: boolean
  usage?: readonly Pick<
    UsageMeterProps,
    "label" | "used" | "limit" | "unit" | "parts"
  >[]
  records: readonly DnsRecord[]
  /** Buttons for the top corner. */
  actions?: React.ReactNode
  now?: Date | string | number
  timeZone?: string
  digits?: "latn" | "arab"
  locale?: Locale
}

function DomainPanel({
  domain,
  expiresAt,
  autoRenew,
  usage = [],
  records,
  actions,
  now,
  timeZone,
  digits,
  locale = "en",
  className,
  ...props
}: DomainPanelProps) {
  const id = React.useId()
  const name = showDomain(domain)

  return (
    <section
      {...props}
      data-slot="domain-panel"
      aria-labelledby={id}
      className={cn(
        "@container w-full min-w-0 rounded-xl border bg-card text-card-foreground",
        className
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
          <h3 id={id} className="min-w-0 text-lg font-semibold break-all">
            <bdi dir="ltr">{name}</bdi>
          </h3>
          <DomainExpiryBadge
            expiresAt={expiresAt}
            autoRenew={autoRenew}
            now={now}
            timeZone={timeZone}
            digits={digits}
            locale={locale}
          />
        </div>
        {actions}
      </header>
      {usage.length ? (
        <div className="grid gap-x-8 gap-y-5 border-b px-5 py-4 @2xl:grid-cols-2">
          {usage.map((one) => (
            <UsageMeter key={one.label} {...one} locale={locale} digits={digits} />
          ))}
        </div>
      ) : null}
      <div className="px-5 py-4">
        <DnsRecordsTable
          records={records}
          domain={domain}
          filter={false}
          locale={locale}
        />
      </div>
    </section>
  )
}

export { DomainPanel, type DomainPanelProps }
