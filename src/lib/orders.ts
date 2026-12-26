import { whatsappNumber } from "./phone"

export type OrderAddress = {
  first_name?: string | null
  last_name?: string | null
  phone?: string | null
  country_code?: string | null
  city?: string | null
  [field: string]: unknown
}

/** The order as the functions in your options receive it. Add more with `fields`. */
export type MessageOrder = {
  id: string
  display_id: number
  email?: string | null
  currency_code: string
  total: number
  customer_id?: string | null
  customer?: { first_name?: string | null; phone?: string | null } | null
  shipping_address?: OrderAddress | null
  billing_address?: OrderAddress | null
  items?: { title: string; quantity: number }[]
  [field: string]: unknown
}

/** The parcel, for `shipped` and `delivered`. */
export type MessageShipment = {
  id: string
  labels?: { tracking_number?: string; tracking_url?: string }[]
}

type From<T> = T | ((order: MessageOrder, shipment?: MessageShipment) => T)

export type OrderMessage = {
  /** The name of a template that Meta approved. */
  template: string
  /** One value for each variable of the template, in its order. */
  variables?: From<unknown[]>
  language?: From<string | undefined>
  header?: From<string | undefined>
  buttons?: From<unknown[]>
  /** Give false to leave this order out. */
  when?: (order: MessageOrder, shipment?: MessageShipment) => boolean
}

export type Moment = "placed" | "shipped" | "delivered" | "canceled"

export type WhatsAppPluginOptions = {
  messages?: Partial<Record<Moment, OrderMessage>>
  /** More fields of the order to load, such as "metadata" or "payment_collections.status". */
  fields?: string[]
}

const NAME = "medusa-notification-whatsapp"

/**
 * This plugin's options in medusa-config.ts. Medusa has a `pluginOptions` argument for subscribers, but leaves it empty,
 * so they are read from the configuration itself.
 */
export function optionsOf(config: { plugins?: unknown[] }): WhatsAppPluginOptions {
  for (const plugin of (config.plugins ?? []) as (string | { resolve?: string; options?: WhatsAppPluginOptions })[]) {
    if (typeof plugin === "object" && plugin?.resolve?.split(/[\\/]/).includes(NAME)) return plugin.options ?? {}
  }
  return {}
}

export const FIELDS = [
  "id",
  "display_id",
  "email",
  "currency_code",
  "total",
  "customer_id",
  "customer.first_name",
  "customer.phone",
  "shipping_address.*",
  "billing_address.*",
  "items.title",
  "items.quantity",
]

/** The customer's WhatsApp number: from the shipping address, then the account, then the billing address. */
export function recipient(order: MessageOrder): string | null {
  const country = order.shipping_address?.country_code ?? order.billing_address?.country_code
  return (
    whatsappNumber(order.shipping_address?.phone, country) ??
    whatsappNumber(order.customer?.phone, country) ??
    whatsappNumber(order.billing_address?.phone, order.billing_address?.country_code ?? country)
  )
}

/** Works out the values of a message for one order. */
export function fill(message: OrderMessage, order: MessageOrder, shipment?: MessageShipment) {
  const value = <T>(from: From<T> | undefined) =>
    typeof from === "function" ? (from as (o: MessageOrder, s?: MessageShipment) => T)(order, shipment) : from
  return {
    variables: value(message.variables) ?? [],
    language: value(message.language),
    header: value(message.header),
    buttons: value(message.buttons),
  }
}
