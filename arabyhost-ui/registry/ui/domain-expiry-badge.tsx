"use client"

import * as React from "react"
import {
  CalendarCheckIcon,
  CalendarClockIcon,
  CalendarXIcon,
  RefreshCwIcon,
} from "lucide-react"

import { type Locale } from "@/lib/domain-name"
import { cn } from "@/lib/utils"

type DomainExpiryLabels = {
  /** `when` is "in 12 days", "tomorrow", "3 days ago". */
  expires: (when: string) => string
  expired: (when: string) => string
  renews: (when: string) => string
  until: (date: string) => string
}

const LABELS: Record<Locale, DomainExpiryLabels> = {
  en: {
    expires: (when) => `Expires ${when}`,
    expired: (when) => `Expired ${when}`,
    renews: (when) => `Renews ${when}`,
    until: (date) => `Valid until ${date}`,
  },
  ar: {
    expires: (when) => `ينتهي ${when}`,
    expired: (when) => `انتهى ${when}`,
    renews: (when) => `يتجدد ${when}`,
    until: (date) => `سارٍ حتى ${date}`,
  },
  fr: {
    expires: (when) => `Expire ${when}`,
    expired: (when) => `Expiré ${when}`,
    renews: (when) => `Renouvelé ${when}`,
    until: (date) => `Valable jusqu’au ${date}`,
  },
}

type DomainExpiryBadgeProps = Omit<React.ComponentProps<"time">, "children"> & {
  expiresAt: Date | string | number
  /** The registrar renews it by itself, so there is nothing to warn about. */
  autoRenew?: boolean
  /** Days before the end when it turns amber, and when it turns red. */
  warnAt?: number
  urgentAt?: number
  /** What today is. The current day when left out. */
  now?: Date | string | number
  locale?: Locale
  timeZone?: string
  digits?: "latn" | "arab"
  labels?: Partial<DomainExpiryLabels>
}

const STATES = {
  fine: {
    icon: CalendarCheckIcon,
    className: "border-border text-foreground",
  },
  renews: {
    icon: RefreshCwIcon,
    className: "border-border text-foreground",
  },
  soon: {
    icon: CalendarClockIcon,
    className:
      "border-amber-600/40 bg-amber-50 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200",
  },
  urgent: {
    icon: CalendarClockIcon,
    className:
      "border-red-600/40 bg-red-50 text-red-800 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200",
  },
  expired: {
    icon: CalendarXIcon,
    className:
      "border-red-700 bg-red-700 text-white dark:border-red-300 dark:bg-red-300 dark:text-red-950",
  },
} as const

function DomainExpiryBadge({
  expiresAt,
  autoRenew = false,
  warnAt = 30,
  urgentAt = 7,
  now,
  locale = "en",
  timeZone,
  digits = "latn",
  labels,
  className,
  ...props
}: DomainExpiryBadgeProps) {
  const words = { ...LABELS[locale], ...labels }
  const [mounted] = React.useState(() => Date.now())
  const end = new Date(expiresAt)
  const days =
    dayNumber(end, timeZone) - dayNumber(new Date(now ?? mounted), timeZone)
  const past = days < 0 || end.getTime() < new Date(now ?? mounted).getTime()

  const state = past
    ? "expired"
    : autoRenew
      ? "renews"
      : days <= urgentAt
        ? "urgent"
        : days <= warnAt
          ? "soon"
          : "fine"
  const { icon: Icon, className: colours } = STATES[state]

  const tag = `${locale}-u-nu-${digits}`
  const when = new Intl.RelativeTimeFormat(tag, { numeric: "auto" }).format(
    days,
    "day"
  )
  const date = new Intl.DateTimeFormat(tag, {
    dateStyle: "long",
    timeZone,
  }).format(end)
  const text = past
    ? words.expired(when)
    : days > 90
      ? words.until(date)
      : autoRenew
        ? words.renews(when)
        : words.expires(when)

  return (
    <time
      {...props}
      data-slot="domain-expiry-badge"
      data-state={state}
      dateTime={end.toISOString()}
      title={date}
      className={cn(
        "inline-flex h-7 w-fit items-center gap-1.5 rounded-md border px-2 text-sm font-medium whitespace-nowrap",
        colours,
        className
      )}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {text}
    </time>
  )
}

/** Days are counted by the calendar: 23:00 today to 01:00 is one day. */
function dayNumber(date: Date, timeZone?: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  }).format(date)
  return Date.parse(`${parts}T00:00:00Z`) / 86_400_000
}

export {
  DomainExpiryBadge,
  type DomainExpiryBadgeProps,
  type DomainExpiryLabels,
}
