"use client"

import * as React from "react"
import { CheckIcon, CopyIcon } from "lucide-react"

import { type Locale } from "@/lib/domain-name"
import { cn } from "@/lib/utils"

const LABELS: Record<Locale, { copy: string; copied: string; failed: string }> = {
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
  const words = LABELS[locale]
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

export { CopyButton, type CopyButtonProps }
