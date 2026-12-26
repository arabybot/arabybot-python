import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  FIELDS,
  fill,
  recipient,
  type MessageOrder,
  type MessageShipment,
  type Moment,
  type WhatsAppPluginOptions,
} from "../lib/orders"

const MOMENTS: Record<string, Moment> = {
  "order.placed": "placed",
  "shipment.created": "shipped",
  "delivery.created": "delivered",
  "order.canceled": "canceled",
}

export default async function whatsappOrderMessages({
  event,
  container,
  pluginOptions,
}: SubscriberArgs<{ id: string; no_notification?: boolean }>) {
  const { messages, fields = [] } = (pluginOptions ?? {}) as WhatsAppPluginOptions
  const moment = MOMENTS[event.name]
  const message = messages?.[moment]
  if (!message || event.data.no_notification) return

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  let orderId: string | undefined = event.data.id
  let shipment: MessageShipment | undefined
  if (moment === "shipped" || moment === "delivered") {
    const { data } = await query.graph({
      entity: "fulfillment",
      fields: ["id", "labels.tracking_number", "labels.tracking_url", "order.id"],
      filters: { id: event.data.id },
    })
    const found = data[0] as unknown as (MessageShipment & { order?: { id: string } }) | undefined
    shipment = found
    orderId = found?.order?.id
  }
  if (!orderId) return

  const { data } = await query.graph({
    entity: "order",
    fields: [...new Set([...FIELDS, ...fields])],
    filters: { id: orderId },
  })
  const order = data[0] as unknown as MessageOrder | undefined
  if (!order || message.when?.(order, shipment) === false) return

  const to = recipient(order)
  if (!to) {
    logger.warn(`WhatsApp: order #${order.display_id} has no complete phone number, so "${message.template}" was not sent.`)
    return
  }

  await container.resolve(Modules.NOTIFICATION).createNotifications({
    to,
    channel: "whatsapp",
    template: message.template,
    data: fill(message, order, shipment),
    trigger_type: event.name,
    resource_type: "order",
    resource_id: order.id,
    receiver_id: order.customer_id ?? null,
    // The same event never sends a second message, even when Medusa or a worker runs it again.
    idempotency_key: `${event.name}-${event.data.id}`,
  })
}

export const config: SubscriberConfig = {
  event: Object.keys(MOMENTS),
  context: { subscriberId: "arabybot-whatsapp-order-messages" },
}
