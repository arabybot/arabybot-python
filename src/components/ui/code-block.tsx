"use client"

import {
  CheckIcon,
  CopyIcon,
  SquareTerminalIcon,
  TriangleAlertIcon,
} from "lucide-react"
import * as React from "react"
import { cn } from "@/lib/utils"

type Locale = "ar" | "en" | "fr"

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

type CodeBlockLabels = {
  copyCode: string
  copyCommands: string
  /** Shown when the code holds characters that change its order on screen. */
  hidden: (count: number) => string
}

const LABELS: Record<Locale, CodeBlockLabels> = {
  en: {
    copyCode: "Copy the code",
    copyCommands: "Copy the commands",
    hidden: (count) =>
      `Hidden direction characters: ${count}. This may not read the way it runs.`,
  },
  ar: {
    copyCode: "نسخ الكود",
    copyCommands: "نسخ الأوامر",
    hidden: (count) =>
      `أحرف اتجاه مخفية: ${count}. قد لا يعمل هذا الكود كما يُقرأ.`,
  },
  fr: {
    copyCode: "Copier le code",
    copyCommands: "Copier les commandes",
    hidden: (count) =>
      `Caractères de direction cachés : ${count}. Ce code peut s’exécuter autrement qu’il ne se lit.`,
  },
}

// The characters behind "Trojan Source" (CVE-2021-42574), and the other
// invisible ones that move Arabic and Latin text around.
const HIDDEN = /([\u061C\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF])/

type CodeBlockProps = Omit<React.ComponentProps<"figure">, "children"> & {
  code: string
  /**
   * In a terminal the lines that begin with "$ " or "# " are commands and the
   * rest is what came out. Only the commands are copied, without their prompt.
   */
  kind?: "code" | "terminal"
  /** A file name or a few words. It follows the page, the code does not. */
  title?: string
  lineNumbers?: boolean
  /** Break long lines instead of scrolling them. */
  wrap?: boolean
  locale?: Locale
  labels?: Partial<CodeBlockLabels>
}

function CodeBlock({
  code,
  kind = "code",
  title,
  lineNumbers = false,
  wrap = false,
  locale = "en",
  labels,
  className,
  ...props
}: CodeBlockProps) {
  const words = { ...LABELS[locale], ...labels }
  const text = code.replace(/\n$/, "")
  const lines = text.split("\n")
  const terminal = kind === "terminal"
  const hidden = text.split(HIDDEN).length >> 1
  const commands = terminal ? commandsIn(lines) : []
  const label = terminal ? words.copyCommands : words.copyCode

  return (
    <figure
      {...props}
      data-slot="code-block"
      data-kind={kind}
      className={cn(
        "m-0 w-full min-w-0 overflow-hidden rounded-lg border bg-card text-sm text-card-foreground",
        className
      )}
    >
      <figcaption className="flex min-h-10 items-center justify-between gap-3 border-b ps-3.5 pe-1">
        <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
          {terminal ? (
            <SquareTerminalIcon aria-hidden="true" className="size-4 shrink-0" />
          ) : null}
          {title ? <bdi className="truncate">{title}</bdi> : null}
        </span>
        <CopyButton
          locale={locale}
          label={label}
          value={terminal && commands.length ? commands.join("\n") : text}
        />
      </figcaption>

      {/* Code runs from left to right in every language. Each line is put in
          order alone, so an Arabic comment cannot pull its neighbours along. */}
      <pre
        dir="ltr"
        tabIndex={0}
        aria-label={title}
        className={cn(
          "overflow-x-auto py-3 text-start font-mono text-[0.8125rem] leading-6 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
          wrap && "break-words whitespace-pre-wrap"
        )}
      >
        <code className="grid w-max min-w-full">
          {lines.map((line, index) => (
            <Line
              key={index}
              line={line}
              number={lineNumbers ? index + 1 : undefined}
              terminal={terminal}
              continued={terminal && index > 0 && isContinued(lines, index)}
            />
          ))}
        </code>
      </pre>

      {hidden > 0 ? (
        <p
          role="note"
          className="flex items-start gap-2 border-t bg-amber-50 px-3.5 py-2.5 text-amber-950 dark:bg-amber-400/10 dark:text-amber-200"
        >
          <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {words.hidden(hidden)}
        </p>
      ) : null}
    </figure>
  )
}

const PROMPT = /^([$#]) /

/** A command that ends in a backslash goes on in the next line. */
function isContinued(lines: readonly string[], index: number): boolean {
  let at = index - 1
  if (!lines[at].endsWith("\\")) return false
  while (at > 0 && lines[at - 1].endsWith("\\")) at--
  return PROMPT.test(lines[at])
}

function commandsIn(lines: readonly string[]): string[] {
  return lines.flatMap((line, index) =>
    PROMPT.test(line)
      ? [line.replace(PROMPT, "")]
      : index > 0 && isContinued(lines, index)
        ? [line]
        : []
  )
}

function Line({
  line,
  number,
  terminal,
  continued,
}: {
  line: string
  number?: number
  terminal: boolean
  continued: boolean
}) {
  const prompt = terminal ? PROMPT.exec(line)?.[1] : undefined
  const output = terminal && !prompt && !continued
  const text = prompt ? line.slice(2) : line

  return (
    <span
      dir="ltr"
      data-line={terminal ? (output ? "output" : "command") : "code"}
      className={cn(
        "flex min-h-6 px-3.5 [unicode-bidi:isolate]",
        output && "text-muted-foreground"
      )}
    >
      {number ? (
        <span
          aria-hidden="true"
          className="me-4 w-6 shrink-0 text-end text-muted-foreground tabular-nums select-none"
        >
          {number}
        </span>
      ) : null}
      {prompt ? (
        <span aria-hidden="true" className="me-2 text-primary select-none">
          {prompt}
        </span>
      ) : null}
      <span className="min-w-0">
        {text.split(HIDDEN).map((piece, index) =>
          index % 2 ? (
            // The character itself is left out, so it cannot act on the line,
            // and its name is drawn in its place.
            <mark
              key={index}
              data-code={nameOf(piece)}
              className="mx-0.5 rounded-sm bg-amber-200 px-1 text-[0.85em] text-amber-950 before:content-[attr(data-code)] dark:bg-amber-300"
            />
          ) : (
            piece
          )
        )}
        {text === "" ? "\u200B" : null}
      </span>
    </span>
  )
}

const nameOf = (char: string) =>
  `U+${char.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`

export { CodeBlock, type CodeBlockLabels, type CodeBlockProps }
