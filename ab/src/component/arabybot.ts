import type { Doc } from "./_generated/dataModel.js";

const API = "https://app.arabybot.com/api/v1/";
const PATIENCE = 30_000;

export type Outcome = {
  /** "again" when nothing is known about the message, or when the answer may be another one later. */
  status: Doc<"messages">["status"] | "again";
  remote: string | null;
  error: { code: string; text: string } | null;
  /** How long ArabyBot asked to wait, in milliseconds. */
  wait: number | null;
};

const ADVICE: Record<number, string> = {
  401: "ArabyBot does not know this send key. Create one in ArabyBot under Developer tools; it starts with abk_.",
  402: "The ArabyBot subscription has ended, or the plan's messages for this month are used up.",
  403: "The plan of this ArabyBot account does not include Developer tools.",
};

/** Asks ArabyBot, and never throws: every answer, and none, is an outcome. */
export async function ask(key: string, method: "GET" | "POST", path: string, body?: object): Promise<Outcome> {
  let answer: Response;
  let data: Record<string, any> | null;
  try {
    answer = await fetch(API + path, {
      method,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "User-Agent": "convex-whatsapp-messages",
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(PATIENCE),
    });
    data = await answer.json().catch(() => null);
  } catch {
    return { status: "again", remote: null, error: { code: "NO_ANSWER", text: "ArabyBot did not answer." }, wait: null };
  }

  if (answer.ok && data?.success) {
    const status = known(data.status);
    const why = status === "failed" ? { code: String(data.error?.meta_code ?? "FAILED"), text: String(data.error?.meta_message ?? "WhatsApp could not deliver the message.") } : null;
    return { status, remote: String(data.id ?? data.message_id), error: why, wait: null };
  }
  const error = {
    code: String(data?.error_code ?? `HTTP_${answer.status}`),
    text: ADVICE[answer.status] ?? String(data?.message_en ?? "ArabyBot could not take the message."),
  };
  const later = answer.ok || answer.status === 408 || answer.status === 429 || answer.status >= 500;
  const seconds = Number(answer.headers.get("Retry-After"));
  return { status: later ? "again" : "failed", remote: null, error, wait: seconds > 0 ? seconds * 1000 : null };
}

function known(status: unknown): Doc<"messages">["status"] {
  return status === "sent" || status === "delivered" || status === "read" || status === "failed" ? status : "accepted";
}
