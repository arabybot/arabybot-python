"use client"

import {
  CircleAlertIcon,
  CopyIcon,
  ExternalLinkIcon,
  FileTextIcon,
  ImageIcon,
  ListIcon,
  MapPinIcon,
  PhoneIcon,
  PlayIcon,
  ReplyIcon,
} from "lucide-react"
import * as React from "react"
import { cn } from "@/lib/utils"

type Locale = "ar" | "en" | "fr"

const FIRST_STRONG = /[A-Za-z\u00C0-\u02B8\u0370-\u058F]|([\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC])/

/** The direction of a text by its first letter, or the fallback when it has none. */
function textDirection(
  text: string,
  fallback: "ltr" | "rtl" = "ltr"
): "ltr" | "rtl" {
  const match = FIRST_STRONG.exec(text)
  if (!match) return fallback
  return match[1] ? "rtl" : "ltr"
}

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

/**
 * A message template in the shape Meta's Graph API gives and takes, so what
 * GET /{waba-id}/message_templates returns can be passed on as it is.
 */
type TemplateButton = {
  type: string // QUICK_REPLY, URL, PHONE_NUMBER, COPY_CODE, OTP, FLOW ...
  text?: string
  url?: string
  phone_number?: string
  example?: string | string[]
}

type NamedExample = { param_name: string; example: string }

type TemplateComponent = {
  type: string // HEADER, BODY, FOOTER, BUTTONS, in either case
  format?: string // TEXT, IMAGE, VIDEO, DOCUMENT, LOCATION
  text?: string
  buttons?: TemplateButton[]
  example?: {
    header_text?: string[]
    header_text_named_params?: NamedExample[]
    body_text?: string[][] | string[]
    body_text_named_params?: NamedExample[]
    header_handle?: string[]
  }
}

type WhatsAppTemplate = {
  name?: string
  language?: string
  category?: string
  components: TemplateComponent[]
}

/** ["Sara", "1024"] for {{1}} and {{2}}, or { name: "Sara" } for {{name}}. */
type TemplateValues = readonly string[] | Readonly<Record<string, string>>

const VARIABLE = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g

type TemplatePart = { text: string } | { variable: string; value?: string }

function templatePart(
  template: WhatsAppTemplate,
  type: "HEADER" | "BODY" | "FOOTER" | "BUTTONS"
): TemplateComponent | undefined {
  return template.components.find((part) => part.type.toUpperCase() === type)
}

/** The sample values that were sent to Meta with the template. */
function templateExamples(part?: TemplateComponent): TemplateValues {
  const example = part?.example
  if (!example) return []
  const named =
    example.body_text_named_params ?? example.header_text_named_params
  if (named) {
    return Object.fromEntries(named.map((one) => [one.param_name, one.example]))
  }
  if (example.header_text) return example.header_text
  const body = example.body_text
  if (!body) return []
  return Array.isArray(body[0]) ? (body[0] as string[]) : (body as string[])
}

function valueOf(values: TemplateValues | undefined, variable: string) {
  if (!values) return undefined
  const value = Array.isArray(values)
    ? (values as readonly string[])[Number(variable) - 1]
    : (values as Readonly<Record<string, string>>)[variable]
  return value === "" ? undefined : value
}

/** Cuts a text at its variables and fills in the ones that have a value. */
function fillTemplate(
  text: string,
  ...sources: (TemplateValues | undefined)[]
): TemplatePart[] {
  const parts: TemplatePart[] = []
  let at = 0
  for (const match of text.matchAll(VARIABLE)) {
    if (match.index > at) parts.push({ text: text.slice(at, match.index) })
    const variable = match[1]
    let value: string | undefined
    for (const source of sources) value ??= valueOf(source, variable)
    parts.push({ variable, value })
    at = match.index + match[0].length
  }
  if (at < text.length) parts.push({ text: text.slice(at) })
  return parts
}

type TemplateIssue =
  | { code: "too_long"; part: "HEADER" | "BODY" | "FOOTER" | "BUTTON"; count: number; max: number }
  | { code: "no_body" }
  | { code: "starts_with_variable" }
  | { code: "ends_with_variable" }
  | { code: "not_sequential" }
  | { code: "header_variables" }
  | { code: "footer_variable" }
  | { code: "too_many_buttons"; count: number; max: number }
  | { code: "buttons_mixed" }

// Meta's documented limits, read in December 2026.
const TEMPLATE_LIMITS = {
  HEADER: 60,
  BODY: 1024,
  FOOTER: 60,
  BUTTON: 40,
  buttons: 10,
} as const

const variablesOf = (text = "") =>
  [...text.matchAll(VARIABLE)].map((match) => match[1])

/**
 * What Meta would refuse because of its form. An empty list is not an approval:
 * the reviewers also read the text itself.
 */
function checkTemplate(template: WhatsAppTemplate): TemplateIssue[] {
  const issues: TemplateIssue[] = []
  const header = templatePart(template, "HEADER")?.text
  const body = templatePart(template, "BODY")?.text?.trim()
  const footer = templatePart(template, "FOOTER")?.text
  const buttons = templatePart(template, "BUTTONS")?.buttons ?? []

  function measure(part: "HEADER" | "BODY" | "FOOTER" | "BUTTON", text = "") {
    const count = [...text].length
    const max = TEMPLATE_LIMITS[part]
    if (count > max) issues.push({ code: "too_long", part, count, max })
  }

  measure("HEADER", header)
  measure("BODY", body)
  measure("FOOTER", footer)
  for (const button of buttons) measure("BUTTON", button.text)

  if (!body) {
    issues.push({ code: "no_body" })
  } else {
    if (/^\{\{/.test(body)) issues.push({ code: "starts_with_variable" })
    if (/\}\}$/.test(body)) issues.push({ code: "ends_with_variable" })
    const numbers = variablesOf(body).filter((name) => /^\d+$/.test(name))
    const wanted = new Set(numbers).size
    if (
      numbers.some((name) => Number(name) < 1 || Number(name) > wanted)
    ) {
      issues.push({ code: "not_sequential" })
    }
  }
  if (variablesOf(header).length > 1) issues.push({ code: "header_variables" })
  if (variablesOf(footer).length > 0) issues.push({ code: "footer_variable" })

  if (buttons.length > TEMPLATE_LIMITS.buttons) {
    issues.push({
      code: "too_many_buttons",
      count: buttons.length,
      max: TEMPLATE_LIMITS.buttons,
    })
  }
  // Quick replies have to stand together, before or after the other buttons.
  const kinds = buttons.map((one) => one.type.toUpperCase() === "QUICK_REPLY")
  const changes = kinds.filter((kind, i) => i > 0 && kind !== kinds[i - 1])
  if (changes.length > 1) issues.push({ code: "buttons_mixed" })

  return issues
}

type TemplatePreviewLabels = {
  preview: string
  media: Record<"IMAGE" | "VIDEO" | "DOCUMENT" | "LOCATION", string>
  allOptions: string
  copyCode: string
  missing: (variable: string) => string
  issues: string
  issue: (issue: TemplateIssue) => string
}

const PART = {
  en: { HEADER: "Header", BODY: "Body", FOOTER: "Footer", BUTTON: "Button" },
  ar: { HEADER: "العنوان", BODY: "النص", FOOTER: "التذييل", BUTTON: "الزر" },
  fr: { HEADER: "En-tête", BODY: "Texte", FOOTER: "Pied de page", BUTTON: "Bouton" },
} as const

const LABELS: Record<Locale, TemplatePreviewLabels> = {
  en: {
    preview: "Template preview",
    media: { IMAGE: "Image", VIDEO: "Video", DOCUMENT: "Document", LOCATION: "Location" },
    allOptions: "See all options",
    copyCode: "Copy code",
    missing: (variable) => `no value for ${variable}`,
    issues: "Meta will refuse this template",
    issue: (issue) => {
      switch (issue.code) {
        case "too_long":
          return `${PART.en[issue.part]}: ${issue.count} characters, the limit is ${issue.max}.`
        case "no_body":
          return "The body is empty."
        case "starts_with_variable":
          return "The body starts with a variable. Put a word before it."
        case "ends_with_variable":
          return "The body ends with a variable. Put a word or a full stop after it."
        case "not_sequential":
          return "Number the variables in order: {{1}}, {{2}}, {{3}}."
        case "header_variables":
          return "The header takes one variable at most."
        case "footer_variable":
          return "The footer takes no variables."
        case "too_many_buttons":
          return `${issue.count} buttons, the limit is ${issue.max}.`
        case "buttons_mixed":
          return "Keep the quick replies together, before or after the other buttons."
      }
    },
  },
  ar: {
    preview: "معاينة القالب",
    media: { IMAGE: "صورة", VIDEO: "فيديو", DOCUMENT: "مستند", LOCATION: "موقع" },
    allOptions: "عرض كل الخيارات",
    copyCode: "نسخ الرمز",
    missing: (variable) => `لا قيمة للمتغير ${variable}`,
    issues: "سترفض ميتا هذا القالب",
    issue: (issue) => {
      switch (issue.code) {
        case "too_long":
          return `${PART.ar[issue.part]}: عدد الأحرف ${issue.count}، والحد ${issue.max}.`
        case "no_body":
          return "نص القالب فارغ."
        case "starts_with_variable":
          return "يبدأ النص بمتغير. ضع قبله كلمة."
        case "ends_with_variable":
          return "ينتهي النص بمتغير. ضع بعده كلمة أو نقطة."
        case "not_sequential":
          return "رقّم المتغيرات بالترتيب، بدءًا من 1 وبلا رقم ناقص."
        case "header_variables":
          return "يقبل العنوان متغيرًا واحدًا على الأكثر."
        case "footer_variable":
          return "لا يقبل التذييل متغيرات."
        case "too_many_buttons":
          return `عدد الأزرار ${issue.count}، والحد ${issue.max}.`
        case "buttons_mixed":
          return "اجمع أزرار الرد السريع معًا، قبل الأزرار الأخرى أو بعدها."
      }
    },
  },
  fr: {
    preview: "Aperçu du modèle",
    media: { IMAGE: "Image", VIDEO: "Vidéo", DOCUMENT: "Document", LOCATION: "Lieu" },
    allOptions: "Voir toutes les options",
    copyCode: "Copier le code",
    missing: (variable) => `pas de valeur pour ${variable}`,
    issues: "Meta refusera ce modèle",
    issue: (issue) => {
      switch (issue.code) {
        case "too_long":
          return `${PART.fr[issue.part]} : ${issue.count} caractères, la limite est ${issue.max}.`
        case "no_body":
          return "Le texte est vide."
        case "starts_with_variable":
          return "Le texte commence par une variable. Ajoutez un mot avant."
        case "ends_with_variable":
          return "Le texte finit par une variable. Ajoutez un mot ou un point après."
        case "not_sequential":
          return "Numérotez les variables dans l’ordre : {{1}}, {{2}}, {{3}}."
        case "header_variables":
          return "L’en-tête accepte une seule variable."
        case "footer_variable":
          return "Le pied de page n’accepte pas de variable."
        case "too_many_buttons":
          return `${issue.count} boutons, la limite est ${issue.max}.`
        case "buttons_mixed":
          return "Gardez les réponses rapides ensemble, avant ou après les autres boutons."
      }
    },
  },
}

const MEDIA_ICON = {
  IMAGE: ImageIcon,
  VIDEO: PlayIcon,
  DOCUMENT: FileTextIcon,
  LOCATION: MapPinIcon,
} as const

type TemplatePreviewProps = Omit<React.ComponentProps<"figure">, "children"> & {
  template: WhatsAppTemplate
  /** Values for the variables. What is left out falls back to the examples. */
  values?: { header?: TemplateValues; body?: TemplateValues }
  /** Show variables without a value as {{1}}, also when there is an example. */
  hideExamples?: boolean
  /** An <img> or anything else for an image, video, document or map header. */
  media?: React.ReactNode
  /** List what Meta would refuse. On by default. */
  checks?: boolean
  /** The language of the words around the message, not of the message. */
  locale?: Locale
  labels?: Partial<TemplatePreviewLabels>
}

function TemplatePreview({
  template,
  values,
  hideExamples = false,
  media,
  checks = true,
  locale = "en",
  labels,
  className,
  ...props
}: TemplatePreviewProps) {
  const words = { ...LABELS[locale], ...labels }
  const header = templatePart(template, "HEADER")
  const body = templatePart(template, "BODY")
  const footer = templatePart(template, "FOOTER")
  const buttons = templatePart(template, "BUTTONS")?.buttons ?? []
  const issues = checks ? checkTemplate(template) : []

  // The message has the direction of its own language, whatever page it is on.
  const direction = /^(ar|fa|he|ur)\b/i.test(template.language ?? "")
    ? "rtl"
    : textDirection(body?.text ?? "")
  const format = (header?.format ?? "TEXT").toUpperCase()
  const mediaKind = format in MEDIA_ICON ? (format as keyof typeof MEDIA_ICON) : null
  const MediaIcon = mediaKind ? MEDIA_ICON[mediaKind] : null

  const filled = (
    part: typeof body,
    given: TemplateValues | undefined
  ): React.ReactNode => (
    <Filled
      text={part?.text ?? ""}
      sources={[given, hideExamples ? undefined : templateExamples(part)]}
      missing={words.missing}
    />
  )

  // WhatsApp itself shows two of them and a list when there are more than three.
  const visible = buttons.length > 3 ? buttons.slice(0, 2) : buttons

  return (
    <figure
      {...props}
      data-slot="template-preview"
      aria-label={props["aria-label"] ?? words.preview}
      className={cn("m-0 grid w-full max-w-sm gap-3", className)}
    >
      <div
        dir={direction}
        lang={template.language?.replace("_", "-")}
        className="overflow-hidden rounded-xl rounded-ss-sm border bg-card text-start text-sm leading-relaxed text-card-foreground"
      >
        {mediaKind && MediaIcon ? (
          <div className="p-1.5 pb-0">
            {media ?? (
              <div
                className={cn(
                  "flex items-center justify-center gap-2 rounded-lg bg-muted text-muted-foreground",
                  mediaKind === "DOCUMENT" ? "h-14" : "aspect-[1.91/1]"
                )}
              >
                <MediaIcon aria-hidden="true" className="size-5" />
                <span lang={locale}>{words.media[mediaKind]}</span>
              </div>
            )}
          </div>
        ) : null}
        <div className="grid gap-1.5 px-3.5 py-2.5">
          {header?.text ? (
            <p className="text-[1.05em] font-semibold">
              {filled(header, values?.header)}
            </p>
          ) : null}
          {body?.text ? (
            <p className="break-words whitespace-pre-wrap">
              {filled(body, values?.body)}
            </p>
          ) : null}
          {footer?.text ? (
            <p className="text-xs text-muted-foreground">{footer.text}</p>
          ) : null}
        </div>
        {visible.length > 0 ? (
          <ul className="border-t">
            {visible.map((button, index) => (
              <li key={index} className="border-b last:border-b-0">
                <ButtonRow
                  button={button}
                  copyCode={words.copyCode}
                  mirror={direction === "rtl"}
                />
              </li>
            ))}
            {visible.length < buttons.length ? (
              <li className="flex items-center justify-center gap-2 px-3.5 py-2.5 font-medium text-primary">
                <ListIcon aria-hidden="true" className="size-4" />
                {words.allOptions}
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>

      {issues.length > 0 ? (
        <figcaption className="grid gap-1.5 text-sm">
          <span className="flex items-center gap-1.5 font-medium text-destructive">
            <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
            {words.issues}
          </span>
          <ul className="grid gap-1 ps-5.5 text-muted-foreground">
            {issues.map((issue, index) => (
              <li key={index}>{words.issue(issue)}</li>
            ))}
          </ul>
        </figcaption>
      ) : null}
    </figure>
  )
}

function Filled({
  text,
  sources,
  missing,
}: {
  text: string
  sources: (TemplateValues | undefined)[]
  missing: (variable: string) => string
}) {
  // The text is formatted in one piece, so that *Order {{1}} is ready* is bold
  // from end to end, and the variables are put back into it afterwards.
  const slots: React.ReactNode[] = []
  const marked = fillTemplate(text, ...sources)
    .map((part) => {
      if ("text" in part) return part.text
      slots.push(
        part.value !== undefined ? (
          // A value can be in the other language: <bdi> keeps it from pulling
          // the words and the punctuation around it out of their places.
          <bdi data-variable={part.variable}>{part.value}</bdi>
        ) : (
          <bdi
            dir="ltr"
            title={missing(part.variable)}
            className="rounded-sm border border-dashed border-current/60 px-1 font-mono text-[0.88em]"
          >
            {`{{${part.variable}}}`}
          </bdi>
        )
      )
      return slotMark(slots.length - 1)
    })
    .join("")

  return <>{formatMessage(marked, slots)}</>
}

function ButtonRow({
  button,
  copyCode,
  mirror,
}: {
  button: TemplateButton
  copyCode: string
  mirror: boolean
}) {
  const type = button.type.toUpperCase()
  const Icon =
    type === "URL"
      ? ExternalLinkIcon
      : type === "PHONE_NUMBER" || type === "VOICE_CALL"
        ? PhoneIcon
        : type === "COPY_CODE" || type === "OTP"
          ? CopyIcon
          : ReplyIcon

  return (
    <span
      title={button.url ?? button.phone_number}
      className="flex items-center justify-center gap-2 px-3.5 py-2.5 font-medium text-primary"
    >
      <Icon
        aria-hidden="true"
        // Arrows point the way the language reads; a phone does not turn.
        className={cn(
          "size-4 shrink-0",
          mirror &&
            (Icon === ExternalLinkIcon || Icon === ReplyIcon) &&
            "-scale-x-100"
        )}
      />
      <span dir="auto">{button.text || copyCode}</span>
    </span>
  )
}

export { TemplatePreview, type TemplatePreviewLabels, type TemplatePreviewProps }
