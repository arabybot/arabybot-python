import * as React from "react"

import { type Locale } from "@/lib/domain-name"
import { cn } from "@/lib/utils"

type UsageMeterLabels = {
  of: (used: string, limit: string) => string
  left: (left: string) => string
  full: string
  over: (over: string) => string
  unlimited: string
}

const LABELS: Record<Locale, UsageMeterLabels> = {
  en: {
    of: (used, limit) => `${used} of ${limit}`,
    left: (left) => `${left} left`,
    full: "Nothing left",
    over: (over) => `${over} over the limit`,
    unlimited: "No limit",
  },
  ar: {
    of: (used, limit) => `${used} من ${limit}`,
    left: (left) => `يتبقى ${left}`,
    full: "لم يتبقَّ شيء",
    over: (over) => `زيادة ${over} على الحد`,
    unlimited: "بلا حد",
  },
  fr: {
    of: (used, limit) => `${used} sur ${limit}`,
    left: (left) => `Reste ${left}`,
    full: "Plus rien de libre",
    over: (over) => `${over} au-delà de la limite`,
    unlimited: "Sans limite",
  },
}

type UsageMeterProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** What is measured: "Disk", "Mailboxes". */
  label: string
  used: number
  /** Leave it out, or null, when there is no limit. */
  limit?: number | null
  /** "bytes" writes GB and MB in the page's language, "count" plain numbers. */
  unit?: "bytes" | "count"
  /** 1024 as hosting panels count, 1000 as disk makers do. */
  base?: 1024 | 1000
  /** What fills it. The rest of `used` is shown without a name. */
  parts?: readonly { label: string; value: number }[]
  /** Share of the limit where it turns amber, and where it turns red. */
  warnAt?: number
  urgentAt?: number
  locale?: Locale
  digits?: "latn" | "arab"
  labels?: Partial<UsageMeterLabels>
}

const SHADES = ["opacity-100", "opacity-70", "opacity-45", "opacity-30"] as const

function UsageMeter({
  label,
  used,
  limit,
  unit = "bytes",
  base = 1024,
  parts = [],
  warnAt = 0.8,
  urgentAt = 0.95,
  locale = "en",
  digits = "latn",
  labels,
  className,
  ...props
}: UsageMeterProps) {
  const id = React.useId()
  const words = { ...LABELS[locale], ...labels }
  const tag = `${locale}-u-nu-${digits}`
  const show = (value: number) =>
    unit === "bytes"
      ? formatBytes(value, tag, base)
      : new Intl.NumberFormat(tag).format(value)

  const limited = typeof limit === "number"
  const share = limited ? (limit > 0 ? used / limit : 1) : 0
  const state =
    share >= urgentAt ? "urgent" : share >= warnAt ? "warn" : "fine"
  const left = limited ? limit - used : 0
  const about = !limited
    ? words.unlimited
    : left < 0
      ? words.over(show(-left))
      : left === 0
        ? words.full
        : words.left(show(left))

  // Over the limit the bar is full, and the parts keep their proportions.
  const whole = limited ? Math.max(limit, used) : used
  const width = (value: number) => `${whole > 0 ? (value / whole) * 100 : 0}%`
  const named = parts.reduce((sum, part) => sum + part.value, 0)
  const segments = parts.length
    ? [...parts, { label: "", value: Math.max(0, used - named) }]
    : [{ label: "", value: used }]

  return (
    <div
      {...props}
      data-slot="usage-meter"
      data-state={state}
      className={cn("grid gap-2 text-sm", className)}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span id={id} className="font-medium">
          {label}
        </span>
        <span className="tabular-nums">
          {limited ? words.of(show(used), show(limit)) : show(used)}
        </span>
      </div>

      {limited ? (
        <div
          role="meter"
          aria-labelledby={id}
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={Math.min(used, limit)}
          aria-valuetext={`${words.of(show(used), show(limit))}. ${about}`}
          className={cn(
            "flex h-2.5 gap-0.5 overflow-hidden rounded-sm bg-foreground/10 text-primary",
            state === "warn" && "text-amber-500 dark:text-amber-400",
            state === "urgent" && "text-red-600 dark:text-red-400"
          )}
        >
          {segments.map((part, index) =>
            part.value > 0 ? (
              <span
                key={index}
                style={{ width: width(part.value) }}
                className={cn("h-full bg-current", SHADES[index % SHADES.length])}
              />
            ) : null
          )}
        </div>
      ) : null}

      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-muted-foreground">
        {parts.length ? (
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {parts.map((part, index) => (
              <li key={part.label} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2.5 rounded-[3px] bg-primary",
                    state === "warn" && "bg-amber-500 dark:bg-amber-400",
                    state === "urgent" && "bg-red-600 dark:bg-red-400",
                    SHADES[index % SHADES.length]
                  )}
                />
                {part.label}
                <span className="tabular-nums">{show(part.value)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <span
          className={cn(
            state === "warn" && "font-medium text-amber-800 dark:text-amber-300",
            state === "urgent" && "font-medium text-red-700 dark:text-red-300"
          )}
        >
          {about}
        </span>
      </div>
    </div>
  )
}

const UNITS = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"] as const

/** 6657199309 to "6.2 GB", "6,2 Go" or "6.2 غيغابايت". */
export function formatBytes(
  bytes: number,
  locale: string,
  base: 1024 | 1000 = 1024
): string {
  const power = Math.min(
    UNITS.length - 1,
    Math.max(0, Math.floor(Math.log(Math.max(1, bytes)) / Math.log(base)))
  )
  const value = bytes / base ** power
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: UNITS[power],
    unitDisplay: "short",
    maximumFractionDigits: value < 10 ? 1 : 0,
  }).format(value)
}

export { UsageMeter, type UsageMeterLabels, type UsageMeterProps }
