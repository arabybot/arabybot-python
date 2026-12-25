// Sends one approved WhatsApp template per phone when a Sanity document changes.
// What goes out, and to whom, is decided in sanity.blueprint.ts. This file needs no change and no package.
import {createHash} from 'node:crypto'

const API = 'https://app.arabybot.com/api/v1'

// WhatsApp takes 1024 characters for the whole body of a template, and no line breaks inside a variable.
const VARIABLE = 600
const PHONES = 50
const TURNS = 3
const TIMEOUT = 15_000

type Value = string | number | boolean | null | undefined

/** What the projection in sanity.blueprint.ts may return. */
export interface Alert {
  id: string
  rev: string
  /** A phone, or a list of them. Without it, the phones in WHATSAPP_TO. */
  to?: Value | Value[]
  /** The values of {{1}}, {{2}}… in the template, in order. */
  variables?: Value[]
  template?: string | null
  language?: string | null
  header?: string | null
  buttons?: Value[] | null
}

const oneLine = (value: Value) => String(value ?? '').replace(/\s+/g, ' ').trim()
const cut = (value: string, most: number) => {
  const all = Array.from(value)
  return all.length <= most ? value : `${all.slice(0, most - 1).join('').trim()}…`
}
const shortened = (phone: string) => `${phone.slice(0, 4)}…${phone.slice(-2)}`
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** The digits WhatsApp wants, with the country code, or null when the value is not a phone. */
export function phoneNumber(value: Value): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const latin = String(value)
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
  if (/[^\d\s()+.\-\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(latin)) return null
  const digits = latin.replace(/\D/g, '').replace(/^00/, '')
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null
}

/** The phones of the document, or the team's when the projection names none. */
function phones(alert: Alert, team: string | undefined) {
  const named = 'to' in alert
  const written = named ? [alert.to].flat() : (team ?? '').split(',')
  const good = new Set<string>()
  let bad = 0
  for (const value of written) {
    if (oneLine(value as Value) === '') continue
    const phone = phoneNumber(value as Value)
    if (phone) good.add(phone)
    else bad++
  }
  return {good: [...good], bad, named}
}

export async function handler({event}: {event: {data: Alert}}): Promise<void> {
  const {env} = process
  const alert = event.data
  if (!alert?.id || !alert.rev) {
    throw new Error('The projection in sanity.blueprint.ts must return "id": _id and "rev": _rev')
  }
  const key = env.ARABYBOT_SEND_KEY
  if (!key) {
    throw new Error('ARABYBOT_SEND_KEY is missing. Add it with: npx sanity functions env add <function> ARABYBOT_SEND_KEY <key>')
  }
  const template = oneLine(alert.template) || env.WHATSAPP_TEMPLATE
  if (!template) throw new Error('No template: set WHATSAPP_TEMPLATE, or return "template" from the projection')

  const {good, bad, named} = phones(alert, env.WHATSAPP_TO)
  if (bad) console.warn(`${bad} of the phones ${named ? 'on the document' : 'in WHATSAPP_TO'} left out: write them with the country code`)
  if (!good.length) {
    console.log(`No phone ${named ? 'on the document' : 'in WHATSAPP_TO'}, so no WhatsApp message`)
    return
  }
  if (good.length > PHONES) {
    throw new Error(`${good.length} phones: this function writes to ${PHONES} at most. A message to all customers is a campaign, not an alert`)
  }

  const message = {
    template,
    language: oneLine(alert.language) || env.WHATSAPP_LANGUAGE || 'en',
    variables: (alert.variables ?? []).map((value) => cut(oneLine(value), VARIABLE) || '-'),
    ...(alert.header ? {header: alert.header} : {}),
    ...(alert.buttons?.length ? {buttons: alert.buttons.map(oneLine)} : {}),
    ...(env.WHATSAPP_FROM ? {from: env.WHATSAPP_FROM} : {}),
  }

  const failed: string[] = []
  for (const phone of good) {
    // One message per phone for one revision of a document, however often this runs.
    const reference = `sanity-${createHash('sha256').update([alert.id, alert.rev, template, phone].join('\n')).digest('hex').slice(0, 40)}`
    const reason = await send({...message, to: phone, reference}, key, env.ARABYBOT_API ?? API)
    if (reason) failed.push(`${shortened(phone)}: ${reason}`)
  }
  console.log(`WhatsApp: ${good.length - failed.length} of ${good.length} sent, template ${template}`)
  // A thrown error marks the run as failed in "sanity functions logs".
  if (failed.length) throw new Error(`Not sent. ${failed.join('. ')}`)
}

/** Null when the message is on its way, or the reason it is not. The reference makes a second question safe. */
async function send(message: Record<string, unknown>, key: string, api: string): Promise<string | null> {
  for (let turn = 1; ; turn++) {
    const {reason, again, wait} = await ask(message, key, api)
    if (!reason) return null
    if (!again || turn === TURNS) return reason
    await pause(wait ?? 1000 * 2 ** (turn - 1))
  }
}

async function ask(message: Record<string, unknown>, key: string, api: string): Promise<{reason?: string; again?: boolean; wait?: number}> {
  let response: Response
  try {
    response = await fetch(`${api}/messages/template`, {
      method: 'POST',
      headers: {'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json', 'Accept': 'application/json'},
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(TIMEOUT),
    })
  } catch (error) {
    const {cause, name} = error as {cause?: {code?: string}; name: string}
    return {again: true, reason: `no answer from ArabyBot (${cause?.code ?? name})`}
  }
  const answer = (await response.json().catch(() => ({}))) as Record<string, any>
  if (response.ok && answer.success) return {}

  const seconds = Number(response.headers.get('retry-after') || answer.retry_after)
  return {
    again: response.status === 429 || response.status >= 500,
    wait: seconds > 0 ? Math.min(seconds, 20) * 1000 : undefined,
    reason: `${answer.message_en || answer.message || 'no reason given'} (${answer.error_code || response.status})`,
  }
}
