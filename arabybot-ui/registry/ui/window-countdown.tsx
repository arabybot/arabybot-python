"use client"

import * as React from "react"

import { type Locale } from "@/lib/arabic-text"
import { cn } from "@/lib/utils"

const HOUR = 60 * 60 * 1000
const CELLS = 24

type WindowCountdownLabels = {
  title: string
  /** `until` is a clock time, with the day in front when it is not today. */
  open: (until: string) => string
  closed: string
  remaining: string
}

const LABELS: Record<Locale, WindowCountdownLabels> = {
  en: {
    title: "Reply window",
    open: (until) => `Write freely until ${until}. After that, templates only.`,
    closed:
      "Closed. Send an approved template, or wait for the customer to write.",
    remaining: "left",
  },
  ar: {
    title: "نافذة الرد",
    open: (until) => `اكتب بحرية حتى ${until}، وبعدها بالقوالب المعتمدة فقط.`,
    closed: "انتهت. أرسل قالبًا معتمدًا، أو انتظر رسالة من العميل.",
    remaining: "باقية",
  },
  fr: {
    title: "Fenêtre de réponse",
    open: (until) =>
      `Écrivez librement jusqu’à ${until}. Ensuite, modèles uniquement.`,
    closed:
      "Fermée. Envoyez un modèle approuvé, ou attendez un message du client.",
    remaining: "restantes",
  },
}

type WindowCountdownProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** When the customer last wrote. Each new message starts the window again. */
  lastMessageAt: Date | string | number
  /** Length of the window. WhatsApp's is 24 hours. */
  hours?: number
  /** From how many hours before the end it is shown in amber. */
  soon?: number
  locale?: Locale
  timeZone?: string
  digits?: "latn" | "arab"
  /** Stops the clock at a moment: for the server, tests and pictures. */
  now?: Date | string | number
  /** Runs once, when the window closes while this is on the page. */
  onClose?: () => void
  labels?: Partial<WindowCountdownLabels>
}

function WindowCountdown({
  lastMessageAt,
  hours = 24,
  soon = 2,
  locale = "en",
  timeZone,
  digits = "latn",
  now: fixed,
  onClose,
  labels,
  className,
  ...props
}: WindowCountdownProps) {
  const words = { ...LABELS[locale], ...labels }
  const ends = new Date(lastMessageAt).getTime() + hours * HOUR
  const now = useNow(fixed, ends)
  const left = now === null ? null : Math.max(0, ends - now)
  const closed = left === 0
  const amber = left !== null && !closed && left <= soon * HOUR

  const closeRef = React.useRef(onClose)
  React.useEffect(() => {
    closeRef.current = onClose
  })
  const wasOpen = React.useRef(false)
  React.useEffect(() => {
    if (closed && wasOpen.current) closeRef.current?.()
    wasOpen.current = !closed
  }, [closed])

  const tag = `${locale}-u-nu-${digits}`
  const cell = (hours * HOUR) / CELLS

  return (
    <div
      {...props}
      data-slot="window-countdown"
      data-state={closed ? "closed" : amber ? "soon" : "open"}
      className={cn("grid gap-2 text-sm", className)}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{words.title}</span>
        <span
          role="timer"
          aria-label={left === null ? undefined : inWords(left, tag)}
          className={cn(
            "flex items-baseline gap-1.5",
            amber && "text-amber-700 dark:text-amber-300",
            closed && "text-muted-foreground"
          )}
        >
          <bdi
            dir="ltr"
            aria-hidden="true"
            className="font-mono text-base font-medium tabular-nums"
          >
            {left === null ? "--:--:--" : clock(left, tag)}
          </bdi>
          <span aria-hidden="true" className="text-xs text-muted-foreground">
            {words.remaining}
          </span>
        </span>
      </div>

      {/* One cell for each hour. They empty from the side the language starts. */}
      <div aria-hidden="true" className="flex h-3 gap-[3px]">
        {Array.from({ length: CELLS }, (_, index) => {
          const gone = hours * HOUR - (left ?? hours * HOUR)
          const spent = Math.min(1, Math.max(0, (gone - index * cell) / cell))
          return (
            <span
              key={index}
              className="flex flex-1 justify-end overflow-hidden rounded-[2px] bg-foreground/10"
            >
              <span
                style={{ width: `${(1 - spent) * 100}%` }}
                className={cn(
                  "h-full bg-primary",
                  amber && "bg-amber-500 dark:bg-amber-400"
                )}
              />
            </span>
          )
        })}
      </div>

      <p className="text-muted-foreground">
        {closed ? words.closed : words.open(until(ends, now, tag, timeZone))}
      </p>
    </div>
  )
}

/** Ticks every second, and only while there is something left to count. */
function useNow(fixed: Date | string | number | undefined, ends: number) {
  const [now, setNow] = React.useState<number | null>(
    fixed === undefined ? null : new Date(fixed).getTime()
  )
  React.useEffect(() => {
    if (fixed !== undefined) return
    const tick = () => {
      const time = Date.now()
      setNow(time)
      if (time >= ends) clearInterval(timer)
    }
    const timer = setInterval(tick, 1000)
    const first = setTimeout(tick, 0)
    return () => {
      clearInterval(timer)
      clearTimeout(first)
    }
  }, [fixed, ends])
  return fixed === undefined ? now : new Date(fixed).getTime()
}

/** 5:12:33, in the digits of the page. */
function clock(ms: number, tag: string) {
  const seconds = Math.ceil(ms / 1000)
  const two = new Intl.NumberFormat(tag, {
    minimumIntegerDigits: 2,
    useGrouping: false,
  })
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((part) => two.format(part))
    .join(":")
}

/** "5 hours, 12 minutes", for a screen reader. */
function inWords(ms: number, tag: string) {
  const minutes = Math.ceil(ms / 60000)
  const unit = (value: number, name: "hour" | "minute") =>
    new Intl.NumberFormat(tag, {
      style: "unit",
      unit: name,
      unitDisplay: "long",
    }).format(value)
  const parts = [
    minutes >= 60 ? unit(Math.floor(minutes / 60), "hour") : "",
    minutes % 60 || minutes === 0 ? unit(minutes % 60, "minute") : "",
  ].filter(Boolean)
  return new Intl.ListFormat(tag, { type: "unit" }).format(parts)
}

function until(ends: number, now: number | null, tag: string, timeZone?: string) {
  const day = new Intl.DateTimeFormat("en-CA", { dateStyle: "short", timeZone })
  const sameDay = now !== null && day.format(ends) === day.format(now)
  return new Intl.DateTimeFormat(tag, {
    weekday: sameDay ? undefined : "long",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(ends)
}

export {
  WindowCountdown,
  type WindowCountdownLabels,
  type WindowCountdownProps,
}
