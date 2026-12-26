/**
 * A message template in the shape Meta's Graph API gives and takes, so what
 * GET /{waba-id}/message_templates returns can be passed on as it is.
 */
export type TemplateButton = {
  type: string // QUICK_REPLY, URL, PHONE_NUMBER, COPY_CODE, OTP, FLOW ...
  text?: string
  url?: string
  phone_number?: string
  example?: string | string[]
}

type NamedExample = { param_name: string; example: string }

export type TemplateComponent = {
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

export type WhatsAppTemplate = {
  name?: string
  language?: string
  category?: string
  components: TemplateComponent[]
}

/** ["Sara", "1024"] for {{1}} and {{2}}, or { name: "Sara" } for {{name}}. */
export type TemplateValues = readonly string[] | Readonly<Record<string, string>>

const VARIABLE = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g

export type TemplatePart = { text: string } | { variable: string; value?: string }

export function templatePart(
  template: WhatsAppTemplate,
  type: "HEADER" | "BODY" | "FOOTER" | "BUTTONS"
): TemplateComponent | undefined {
  return template.components.find((part) => part.type.toUpperCase() === type)
}

/** The sample values that were sent to Meta with the template. */
export function templateExamples(part?: TemplateComponent): TemplateValues {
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
export function fillTemplate(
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

export type TemplateIssue =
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
export const TEMPLATE_LIMITS = {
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
export function checkTemplate(template: WhatsAppTemplate): TemplateIssue[] {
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
