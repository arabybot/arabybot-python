import { AbstractNotificationProviderService, MedusaError } from "@medusajs/framework/utils"
import type { ProviderSendNotificationDTO, ProviderSendNotificationResultsDTO } from "@medusajs/framework/types"
import { send, type Message } from "../../lib/arabybot"
import { whatsappNumber } from "../../lib/phone"

export type WhatsAppProviderOptions = {
  /** The send key of your ArabyBot account. It starts with abk_. */
  apiKey: string
  /** The WhatsApp number to send from, when your account has more than one. */
  from?: string
  /** The language code of your templates, such as "ar" or "en". */
  language?: string
}

/** What a workflow or subscriber may put in `data`. */
export type WhatsAppData = {
  variables?: unknown[]
  language?: string
  header?: string
  buttons?: unknown[]
  /** Two letters. Only needed for numbers written without their country code. */
  country_code?: string
}

export class WhatsAppNotificationService extends AbstractNotificationProviderService {
  static identifier = "arabybot-whatsapp"

  protected readonly options_: WhatsAppProviderOptions

  static validateOptions(options: Record<string, unknown>) {
    if (typeof options.apiKey !== "string" || !options.apiKey.trim()) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "medusa-notification-whatsapp needs apiKey, the send key of your ArabyBot account. Is the environment variable set?"
      )
    }
    if (options.from && !whatsappNumber(options.from)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "medusa-notification-whatsapp: from is not a phone number with its country code."
      )
    }
  }

  constructor(_container: unknown, options: WhatsAppProviderOptions) {
    super()
    this.options_ = options
  }

  async send(notification: ProviderSendNotificationDTO): Promise<ProviderSendNotificationResultsDTO> {
    const { apiKey, from, language } = this.options_
    const data = (notification.data ?? {}) as WhatsAppData

    const to = whatsappNumber(notification.to, data.country_code)
    if (!to) refuse("the recipient is not a complete phone number. Write it with its country code, like +201001234567.")

    const message: Message = { to }
    const sender = whatsappNumber(notification.from ?? from)
    if (sender) message.from = sender

    // Medusa hands over the whole notification, and with it the key that keeps it from going twice.
    const reference = (notification as { idempotency_key?: string | null }).idempotency_key
    if (reference) message.reference = reference.slice(0, 100)

    if (notification.template) {
      message.template = notification.template
      message.variables = filled(data.variables, "variable")
      if (data.language ?? language) message.language = data.language ?? language
      if (data.header) message.header = String(data.header)
      const buttons = filled(data.buttons, "button value")
      if (buttons.length) message.buttons = buttons
    } else {
      message.text = notification.content?.text?.trim()
      if (!message.text) refuse("there is neither a template nor content.text.")
    }

    const sent = await send(apiKey, message)
    return { id: sent.id }
  }
}

/** WhatsApp refuses a template with an empty value, and one with a line break or a tab in it. */
function filled(list: unknown[] | undefined, name: string): string[] {
  return (list ?? []).map((value, at) => {
    const text = value === null || value === undefined ? "" : String(value).replace(/\s+/g, " ").trim()
    if (!text) refuse(`${name} ${at + 1} of the template is empty.`)
    return text
  })
}

function refuse(why: string): never {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, `WhatsApp message not sent: ${why}`)
}

export default WhatsAppNotificationService
