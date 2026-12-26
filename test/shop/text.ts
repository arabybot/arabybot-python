// Run with "medusa exec": sends the same text twice, as a workflow that is repeated would.
import { Modules } from "@medusajs/framework/utils"

export default async function text({ container }) {
  const message = { to: "+201001234567", channel: "whatsapp", template: "", content: { text: "Your refund is on its way." }, idempotency_key: "refund-1" }
  for (let time = 0; time < 2; time++) await container.resolve(Modules.NOTIFICATION).createNotifications(message)
}
