"use client"

import * as React from "react"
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

import { textDirection, type Locale } from "@/lib/arabic-text"
import { formatMessage, slotMark } from "@/lib/message-text"
import { cn } from "@/lib/utils"
import {
  checkTemplate,
  fillTemplate,
  templateExamples,
  templatePart,
  type TemplateButton,
  type TemplateIssue,
  type TemplateValues,
  type WhatsAppTemplate,
} from "@/lib/whatsapp-template"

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
