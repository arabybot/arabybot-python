import { readArabPhone } from "@/lib/arab-phone"

export type ChatChannel = "whatsapp" | "messenger" | "instagram"

export type ChatLinkOptions = {
  channel?: ChatChannel
  /**
   * A phone number for WhatsApp, written in any way. A page name for
   * Messenger, a user name for Instagram.
   */
  to: string
  /** For a WhatsApp number written without its calling code. */
  country?: string
  /** WhatsApp: the message that is already typed when the chat opens. */
  text?: string
  /** Messenger and Instagram: comes back in the webhook, to know the source. */
  source?: string
}

/** The address that opens a chat. Empty when the phone number is not one. */
export function chatLink({
  channel = "whatsapp",
  to,
  country,
  text,
  source,
}: ChatLinkOptions): string {
  if (channel !== "whatsapp") {
    const name = encodeURIComponent(to.trim().replace(/^@/, ""))
    if (!name) return ""
    const base =
      channel === "messenger"
        ? `https://m.me/${name}`
        : `https://ig.me/m/${name}`
    return source ? `${base}?ref=${encodeURIComponent(source)}` : base
  }

  const phone = readArabPhone(to, country)
  // A number from outside the Arab countries is used as it is when it is
  // written in full, with a plus or 00 in front.
  const full = /^\s*(\+|00)/.test(to)
    ? to.replace(/\D/g, "").replace(/^00/, "")
    : ""
  const number = phone.e164.slice(1) || (full.length >= 8 ? full : "")
  if (!number) return ""
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`
}
