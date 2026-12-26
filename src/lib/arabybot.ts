const API = "https://app.arabybot.com/api/v1/"
const PATIENCE = 30_000

export type Message = {
  to: string
  from?: string
  reference?: string
  text?: string
  template?: string
  language?: string
  variables?: string[]
  header?: string
  buttons?: string[]
}

export type Sent = { id: string; status: string; duplicate: boolean }

const ADVICE: Record<number, string> = {
  401: "ArabyBot does not know this send key. Create one in ArabyBot under Developer tools; it starts with abk_.",
  402: "The ArabyBot subscription has ended, or the plan's messages for this month are used up.",
  403: "The plan of this ArabyBot account does not include Developer tools.",
  429: "Too many requests with this key in one minute.",
}

/** Hands one message to ArabyBot, or throws an error that says why it was refused. */
export async function send(key: string, message: Message): Promise<Sent> {
  let answer: Response
  try {
    answer = await fetch(`${API}messages/${message.template ? "template" : "text"}`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "User-Agent": "medusa-notification-whatsapp",
      },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(PATIENCE),
    })
  } catch {
    throw new Error(
      `ArabyBot did not answer, so the message may or may not have gone.${message.reference ? " Sending it again with the same idempotency key is safe: it goes once." : ""}`
    )
  }

  const data = (await answer.json().catch(() => null)) as Record<string, unknown> | null
  if (answer.ok && data?.success) {
    return {
      id: String(data.message_id ?? data.id),
      status: String(data.status ?? "accepted"),
      duplicate: data.duplicate === true,
    }
  }

  const reason = ADVICE[answer.status] ?? data?.message_en ?? "ArabyBot could not take the message."
  throw new Error(`${reason} (${data?.error_code ?? `HTTP ${answer.status}`})`)
}
