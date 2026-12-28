"use client"

import {
  BotIcon,
  CheckCheckIcon,
  CheckIcon,
  CircleAlertIcon,
  ClockIcon,
  LockIcon,
} from "lucide-react"
import * as React from "react"
import { cn } from "@/lib/utils"

type Locale = "ar" | "en" | "fr"

type Rule = {
  kind: "block" | "code" | "link" | "ltr" | "bold" | "italic" | "strike"
  find: RegExp
}

// In this order when two begin at the same place.
const RULES: readonly Rule[] = [
  { kind: "block", find: /```([\s\S]+?)```/ },
  { kind: "code", find: /`([^`\n]+)`/ },
  {
    kind: "link",
    find: /(https?:\/\/[^\s<>"'،؛]*[^\s<>"'.,!?،؛؟)\]])/,
  },
  // Phone numbers, dates and order numbers with dashes. Inside Arabic they come
  // out back to front unless they are kept apart from the words around them.
  { kind: "ltr", find: /(\+?[0-9٠-٩](?:[ ()/:.-]{0,2}[0-9٠-٩]){5,17})/ },
  { kind: "bold", find: mark("\\*") },
  { kind: "italic", find: mark("_") },
  { kind: "strike", find: mark("~") },
]

/** *like this*, but not 2*3*4 and not * like this *. */
function mark(sign: string) {
  return new RegExp(
    `(?<![\\p{L}\\p{N}])${sign}(?=\\S)([^\\n]+?)(?<=\\S)${sign}(?![\\p{L}\\p{N}])`,
    "u"
  )
}

// Slots are written into the text as private characters, one each.
const SLOT = 0xe000

const SLOTS = /([\uE000-\uF8FF])/

/** The character that stands for slots[index] in the text. */
const slotMark = (index: number) => String.fromCharCode(SLOT + index)

type Slots = readonly React.ReactNode[]

/**
 * A chat message as people write it on WhatsApp: *bold*, _italic_, ~struck~,
 * `code`, links, and phone numbers that keep their order inside Arabic.
 * The slots are nodes to put inside the text, where slotMark(0), (1) ... stand.
 */
function formatMessage(text: string, slots: Slots = []): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  let rest = text

  while (rest) {
    let first: { rule: Rule; match: RegExpExecArray } | null = null
    for (const rule of RULES) {
      const match = rule.find.exec(rest)
      if (match && (!first || match.index < first.match.index)) {
        first = { rule, match }
      }
    }
    const plain = first ? rest.slice(0, first.match.index) : rest
    for (const piece of fillSlots(plain, slots)) {
      nodes.push(
        typeof piece === "string" ? (
          piece
        ) : (
          <React.Fragment key={nodes.length}>{piece}</React.Fragment>
        )
      )
    }
    if (!first) break
    nodes.push(
      <React.Fragment key={nodes.length}>
        {nodeOf(first.rule.kind, first.match[1], slots)}
      </React.Fragment>
    )
    rest = rest.slice(first.match.index + first.match[0].length)
  }

  return nodes
}

function fillSlots(text: string, slots: Slots): React.ReactNode[] {
  return text
    .split(SLOTS)
    .filter(Boolean)
    .map((piece) =>
      SLOTS.test(piece) ? slots[piece.charCodeAt(0) - SLOT] : piece
    )
}

function nodeOf(kind: Rule["kind"], inner: string, slots: Slots): React.ReactNode {
  switch (kind) {
    case "block":
    case "code":
      return (
        <code dir="auto" className="font-mono text-[0.92em]">
          {fillSlots(inner, slots).map((piece, index) => (
            <React.Fragment key={index}>{piece}</React.Fragment>
          ))}
        </code>
      )
    case "link":
      // An address with a hole in it cannot be opened yet.
      return SLOTS.test(inner) ? (
        <span dir="ltr" className="[overflow-wrap:anywhere] underline underline-offset-2">
          {fillSlots(inner, slots).map((piece, index) => (
            <React.Fragment key={index}>{piece}</React.Fragment>
          ))}
        </span>
      ) : (
        <a
          href={inner}
          dir="ltr"
          target="_blank"
          rel="noopener noreferrer"
          className="[overflow-wrap:anywhere] underline underline-offset-2"
        >
          {inner}
        </a>
      )
    case "ltr":
      return (
        <bdi dir="ltr" className="whitespace-nowrap">
          {inner}
        </bdi>
      )
    case "bold":
      return (
        <strong className="font-semibold">{formatMessage(inner, slots)}</strong>
      )
    case "italic":
      return <em>{formatMessage(inner, slots)}</em>
    case "strike":
      return <s>{formatMessage(inner, slots)}</s>
  }
}

type ChatStatus = "sending" | "sent" | "delivered" | "read" | "failed"

type ChatMessage = {
  id: string
  /** "in" is the customer, "out" is your side, "note" is seen by your team only. */
  kind: "in" | "out" | "note"
  at: Date | string | number
  text?: string
  /** An image, a file, a template preview: shown above the text. */
  media?: React.ReactNode
  /** Who wrote it. Shown when it changes, so a shared inbox stays readable. */
  author?: string
  /** Marks an answer that a bot wrote. */
  bot?: boolean
  /** Only for "out". */
  status?: ChatStatus
  /** The message this one answers. */
  quote?: { author?: string; text: string }
}

type ChatThreadLabels = {
  thread: string
  today: string
  yesterday: string
  bot: string
  note: string
  status: Record<ChatStatus, string>
}

const LABELS: Record<Locale, ChatThreadLabels> = {
  en: {
    thread: "Conversation",
    today: "Today",
    yesterday: "Yesterday",
    bot: "Bot",
    note: "Team note",
    status: {
      sending: "Sending",
      sent: "Sent",
      delivered: "Delivered",
      read: "Read",
      failed: "Not sent",
    },
  },
  ar: {
    thread: "المحادثة",
    today: "اليوم",
    yesterday: "أمس",
    bot: "بوت",
    note: "ملاحظة للفريق",
    status: {
      sending: "جارٍ الإرسال",
      sent: "أُرسلت",
      delivered: "وصلت",
      read: "قُرئت",
      failed: "لم تُرسل",
    },
  },
  fr: {
    thread: "Conversation",
    today: "Aujourd’hui",
    yesterday: "Hier",
    bot: "Bot",
    note: "Note d’équipe",
    status: {
      sending: "Envoi en cours",
      sent: "Envoyé",
      delivered: "Distribué",
      read: "Lu",
      failed: "Non envoyé",
    },
  },
}

const STATUS_ICON = {
  sending: ClockIcon,
  sent: CheckIcon,
  delivered: CheckCheckIcon,
  read: CheckCheckIcon,
  failed: CircleAlertIcon,
} satisfies Record<ChatStatus, React.ElementType>

// Messages of one person within this time read as one turn.
const TURN = 5 * 60 * 1000

type ChatThreadProps = Omit<React.ComponentProps<"div">, "children"> & {
  messages: readonly ChatMessage[]
  locale?: Locale
  /** IANA name, as in "Africa/Cairo". Needed for the same times on the server. */
  timeZone?: string
  /** What "today" is. The current time when left out. */
  now?: Date | string | number
  /** Clock digits: 10:42 or ١٠:٤٢. */
  digits?: "latn" | "arab"
  labels?: Partial<ChatThreadLabels>
}

function ChatThread({
  messages,
  locale = "en",
  timeZone,
  now,
  digits = "latn",
  labels,
  className,
  ...props
}: ChatThreadProps) {
  const words = { ...LABELS[locale], ...labels }
  const tag = `${locale}-u-nu-${digits}`
  const clock = new Intl.DateTimeFormat(tag, {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  })
  const dayKey = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  })
  const dayName = new Intl.DateTimeFormat(tag, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone,
  })

  const [mounted] = React.useState(() => new Date(now ?? Date.now()))
  const today = now === undefined ? mounted : new Date(now)
  const todayKey = dayKey.format(today)
  const yesterdayKey = dayKey.format(today.getTime() - 24 * 60 * 60 * 1000)

  function nameOfDay(at: Date) {
    const key = dayKey.format(at)
    if (key === todayKey) return words.today
    if (key === yesterdayKey) return words.yesterday
    return dayName.format(at)
  }

  return (
    <div
      {...props}
      data-slot="chat-thread"
      role="log"
      aria-label={props["aria-label"] ?? words.thread}
      className={cn("flex flex-col text-sm", className)}
    >
      <ol className="flex flex-col">
        {messages.map((message, index) => {
          const at = new Date(message.at)
          const before = messages[index - 1]
          const after = messages[index + 1]
          const newDay =
            !before || dayKey.format(new Date(before.at)) !== dayKey.format(at)
          const starts = newDay || !sameTurn(before, message)
          const ends =
            !after ||
            dayKey.format(new Date(after.at)) !== dayKey.format(at) ||
            !sameTurn(message, after)

          return (
            <li
              key={message.id}
              data-kind={message.kind}
              className={cn("flex flex-col", starts ? "mt-4 first:mt-0" : "mt-1")}
            >
              {newDay ? (
                <div className="mb-4 flex items-center gap-3 text-xs text-muted-foreground">
                  <span aria-hidden="true" className="h-px flex-1 bg-border" />
                  <time dateTime={dayKey.format(at)}>{nameOfDay(at)}</time>
                  <span aria-hidden="true" className="h-px flex-1 bg-border" />
                </div>
              ) : null}
              <Message
                message={message}
                starts={starts}
                ends={ends}
                time={clock.format(at)}
                words={words}
              />
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function sameTurn(a: ChatMessage, b: ChatMessage) {
  return (
    a.kind === b.kind &&
    a.author === b.author &&
    a.bot === b.bot &&
    new Date(b.at).getTime() - new Date(a.at).getTime() < TURN
  )
}

function Message({
  message,
  starts,
  ends,
  time,
  words,
}: {
  message: ChatMessage
  starts: boolean
  ends: boolean
  time: string
  words: ChatThreadLabels
}) {
  const { kind, author, bot, status, quote, text, media } = message
  const out = kind === "out"
  const failed = out && status === "failed"
  // A failed message says so itself, also in the middle of a turn.
  const showMeta = ends || failed
  const StatusIcon = status ? STATUS_ICON[status] : null

  return (
    <div
      className={cn(
        "flex max-w-[82%] min-w-0 flex-col",
        kind === "in" && "items-start self-start",
        out && "items-end self-end",
        kind === "note" && "w-full max-w-full"
      )}
    >
      {starts && (author || bot || kind === "note") ? (
        <div className="mb-1 flex items-center gap-1.5 px-1 text-xs font-medium text-muted-foreground">
          {kind === "note" ? (
            <>
              <LockIcon aria-hidden="true" className="size-3" />
              <span>{words.note}</span>
              {author ? <span aria-hidden="true">·</span> : null}
            </>
          ) : null}
          {author ? <bdi>{author}</bdi> : null}
          {bot ? (
            <span className="inline-flex items-center gap-1 rounded-sm bg-muted px-1.5 py-px text-foreground">
              <BotIcon aria-hidden="true" className="size-3" />
              {words.bot}
            </span>
          ) : null}
        </div>
      ) : null}

      <div
        className={cn(
          "max-w-full min-w-0 rounded-2xl px-3.5 py-2 leading-relaxed",
          kind === "in" && "bg-muted text-foreground",
          kind === "in" && ends && "rounded-es-sm",
          out && "bg-primary text-primary-foreground",
          out && ends && "rounded-ee-sm",
          failed &&
            "border border-dashed border-destructive bg-transparent text-foreground",
          kind === "note" &&
            "rounded-md border border-dashed border-amber-600/50 bg-amber-50 text-amber-950 dark:border-amber-400/40 dark:bg-amber-400/10 dark:text-amber-100"
        )}
      >
        {quote ? (
          <blockquote className="mb-1.5 border-s-2 border-current/50 ps-2.5 text-[0.92em]">
            {quote.author ? (
              <bdi className="block font-medium">{quote.author}</bdi>
            ) : null}
            <span dir="auto" className="line-clamp-2">
              {quote.text}
            </span>
          </blockquote>
        ) : null}
        {media ? <div className="my-1">{media}</div> : null}
        {text ? (
          // Each message keeps its own direction: an English line inside an
          // Arabic conversation still starts at the left of its bubble.
          <p dir="auto" className="break-words whitespace-pre-wrap">
            {formatMessage(text)}
          </p>
        ) : null}
      </div>

      <div
        className={cn(
          "mt-1 flex items-center gap-1.5 px-1 text-xs text-muted-foreground",
          !showMeta && "sr-only"
        )}
      >
        <time dateTime={new Date(message.at).toISOString()}>{time}</time>
        {out && status && StatusIcon ? (
          <span
            className={cn(
              "inline-flex items-center gap-1",
              status === "read" && "font-medium text-foreground",
              failed && "font-medium text-destructive"
            )}
          >
            <StatusIcon aria-hidden="true" className="size-3.5" />
            {words.status[status]}
          </span>
        ) : null}
      </div>
    </div>
  )
}

export {
  ChatThread,
  type ChatMessage,
  type ChatStatus,
  type ChatThreadLabels,
  type ChatThreadProps,
}
