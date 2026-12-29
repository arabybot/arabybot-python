// When a domain ends. Asked of its own registry, first over RDAP, the public service that replaced WHOIS, and for the country endings that have none over WHOIS.
import { connect } from 'node:net'
import { resolveNs } from 'node:dns/promises'

export type State = 'ok' | 'expired' | 'hold' | 'redemption' | 'deleted' | 'none' | 'free' | 'silent'
export type Found = { state: State; name: string; ends: number; registrar: string }
type Answer = { status: number; data: any }
type Get = (url: string) => Promise<Answer>
type Talk = (server: string, question: string) => Promise<string | null>

const LIST = 'https://data.iana.org/rdap/dns.json'
const PATIENCE = 12000
const PAUSE = 300
const headers = { Accept: 'application/rdap+json, application/json' }

// What a registry says about a domain that does not work or is about to be lost. The worst comes first.
const TROUBLE: Array<[State, string[]]> = [['deleted', ['pending delete']], ['redemption', ['redemption period', 'pending restore']], ['hold', ['client hold', 'server hold']]]

const array = (value: unknown): any[] => (Array.isArray(value) ? value : [])
const nothing = (state: State): Found => ({ state, name: '', ends: 0, registrar: '' })

export class Registries {
  #servers: Map<string, string> | null = null
  #whois = new Map<string, string>()
  #last: Promise<unknown> = Promise.resolve()
  #get: Get
  #talk: Talk
  #inUse: (name: string) => Promise<boolean>

  constructor(get: Get = download, talk: Talk = ask, inUse: (name: string) => Promise<boolean> = delegated) {
    this.#get = get
    this.#talk = talk
    this.#inUse = inUse
  }

  /** { state: ok, expired, hold, redemption, deleted, none (no public date), free (nobody has it), silent; name: the registered part; ends: a time or 0; registrar } */
  async read(name: string): Promise<Found> {
    // One after the other, because registries slow down who asks too fast.
    const turn = this.#last.then(() => this.#sure(name)).catch(() => nothing('silent'))
    this.#last = turn.then(() => new Promise((go) => setTimeout(go, PAUSE)))
    return turn
  }

  // Some registries (.ng) say "not found" about names that exist. A name with name servers in the DNS belongs to somebody.
  async #sure(name: string): Promise<Found> {
    const found = await this.#look(name)
    return found.state === 'free' && await this.#inUse(name) ? nothing('none') : found
  }

  async #look(name: string): Promise<Found> {
    this.#servers ??= await this.#load()
    if (!this.#servers) return nothing('silent')
    const parts = name.split('.')
    const ending = parts.at(-1) ?? ''
    const server = this.#servers.get(ending)
    // Every ending has a line in the list or, if it is a country's, perhaps an old WHOIS. Any other ending does not exist.
    if (!server) return /^(?:[a-z]{2}|xn--.+|edu|mil)$/.test(ending) ? this.#old(parts) : nothing('free')
    let found = nothing('free')
    // shop.example.co.uk: first co.uk, which is nobody's domain, then example.co.uk. Some registries answer for co.uk
    // too, without a date, so such an answer is only taken when no longer name has one.
    for (let take = 2; take <= Math.min(parts.length, 4); take++) {
      const part = parts.slice(-take).join('.')
      const { status, data } = await this.#get(`${server}domain/${part}`)
      if ([400, 404, 422].includes(status)) continue
      if (status !== 200) return nothing('silent')
      if (data?.objectClassName !== 'domain') continue
      found = { ...details(data), name: part }
      if (found.ends) break
    }
    return found
  }

  async #load(): Promise<Map<string, string> | null> {
    const { status, data } = await this.#get(LIST)
    if (status !== 200 || !data) return null
    const servers = new Map<string, string>()
    for (const service of array(data.services)) {
      const address = array(service?.[1]).find((one) => typeof one === 'string' && one.startsWith('https://'))
      if (address) for (const ending of array(service[0])) servers.set(String(ending).toLowerCase(), address.replace(/\/*$/, '/'))
    }
    return servers.size ? servers : null
  }

  /** WHOIS: IANA knows which server answers for an ending; the answer is text for people. */
  async #old(parts: string[]): Promise<Found> {
    const ending = parts.at(-1) ?? ''
    if (CLOSED.has(ending)) return nothing('none')
    if (!this.#whois.has(ending)) {
      const said = await this.#talk('whois.iana.org', ending)
      if (said === null) return nothing('silent')
      this.#whois.set(ending, said.match(/^whois:\s*([a-z0-9.-]+\.[a-z0-9-]+)\s*$/im)?.[1].toLowerCase() ?? '')
    }
    const server = this.#whois.get(ending)
    if (!server) return nothing('none')
    // com.eg, co.il: two short last parts are the ending together.
    const take = parts.length > 2 && /^(?:com|net|org|edu|gov|gob|mil|ac|co|or|ne|go|info|name|biz|web|sch|k12|nom|firm|gen|ltd|plc|me|ind|press)$/.test(parts.at(-2) ?? '') ? 3 : 2
    const name = parts.slice(-take).join('.')
    const said = await this.#talk(server, name)
    return said === null ? nothing('silent') : { ...text(said, ending), name }
  }
}

function details(answer: any): Found {
  const ends = Date.parse(array(answer.events).find((one) => one?.eventAction === 'expiration')?.eventDate ?? '') || 0
  const states = array(answer.status).map((state) => String(state).toLowerCase())
  const entity = array(answer.entities).find((one) => array(one?.roles).includes('registrar'))
  const line = array(entity?.vcardArray?.[1]).find((one) => one?.[0] === 'fn')
  return { state: judge(states, ends), name: '', ends, registrar: typeof line?.[3] === 'string' ? line[3].trim().slice(0, 80) : '' }
}

function judge(states: string[], ends: number): State {
  const bad = TROUBLE.find(([, words]) => words.some((word) => states.includes(word)))
  return bad ? bad[0] : ends ? (ends < Date.now() ? 'expired' : 'ok') : 'none'
}

// These registries write 05-06-2027 for the fifth of June.
const DAY_FIRST = new Set(['il', 'hk', 'bd', 'im'])
// Spain's registry answers only to computers that were registered with it.
const CLOSED = new Set(['es'])
const MONTH = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** 2027-03-01, 2027.03.01, 2027/03/01, 2027-Mar-01, 01.03.2027, 01/03/2027, 1-Mar-2027, 20270301. A day and a month that could be either way round are left out, unless the registry is known to write the day first. */
export function day(text: string, dayFirst = false): number {
  const t = text.trim()
  let m = t.match(/^(\d{4})[-./ ]?(\d{2})[-./ ]?(\d{2})(?!\d)/)
  if (m) return time(m[1], m[2], m[3])
  m = t.match(/^(\d{4})-([a-z]{3})[a-z]*-(\d{1,2})(?!\d)/i)
  if (m) return time(m[1], MONTH.indexOf(m[2].toLowerCase()) + 1, m[3])
  m = t.match(/^(\d{1,2})[-. /]([a-z]{3})[a-z]*[-. /,]+(\d{4})/i)
  if (m) return time(m[3], MONTH.indexOf(m[2].toLowerCase()) + 1, m[1])
  m = t.match(/^(?:[a-z]{3},? )?([a-z]{3})[a-z]* +(\d{1,2})\b.*?\b(20\d{2})/i)
  if (m) return time(m[3], MONTH.indexOf(m[1].toLowerCase()) + 1, m[2])
  m = t.match(/^(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/) ?? t.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/)
  if (m && (dayFirst || /^\d+\./.test(t) || Number(m[1]) > 12 || m[1] === m[2])) return time(m[3], m[2], m[1])
  return 0
}
function time(y: string, m: string | number, d: string): number {
  const [year, month, date] = [Number(y), Number(m), Number(d)]
  const at = Date.UTC(year, month - 1, date)
  return month >= 1 && month <= 12 && date >= 1 && date <= 31 && year >= 1990 && year < 2150 ? at : 0
}

/** What a WHOIS answer says; the ending tells how its registry writes a date */
export function text(said: string, ending = ''): Found {
  if (/^\W*(?:no match|not found|no entries found|no data found|no object found|domain not found|no information available|object does not exist|nothing found|the queried object does not exist)|\bis (?:free|available)\b|status:\s*(?:free|available)\b|no (?:entries|data|object)s? found/im.test(said)) return nothing('free')
  // "Registrar: X", "Expires on......: X", "[Registrar] X". The words must be the whole name of the line: "Registrar WHOIS Server" is another one.
  const line = (words: string, gap = '[ \\t.]*(?::|\\])'): string => said.match(new RegExp(`^[ \\t%#*[]*(?:${words})${gap}[ \\t]*([^\\s:].*)$`, 'im'))?.[1].trim() ?? ''
  const words = 'registry expiry date|registrar registration expiration date|expiry date|expiration date|expiration time|expire[ -]date|expires on|expires at|expires|expire|exp(?:iry)? date|expiry|paid-till|renewal date|valid until|validity|record expires on|domain expires|date d.expiration|data de expiração|domain expiration date|registered until|有効期限'
  // Japan puts the date of a company's domain behind its state: [State] Connected (2027/03/31)
  const ends = day(line(words) || line(words, '[ \\t]+(?=\\d)') || (said.match(/^\[(?:State|状態)\].*\((\d{4}\/\d{2}\/\d{2})\)/m)?.[1] ?? ''), DAY_FIRST.has(ending))
  const states = [...said.matchAll(/^\s*(?:domain )?status:\s*(.+)$/gim)].map((one) => one[1].replace(/([a-z])([A-Z])/g, '$1 $2').replace(/https?:.*/, '').trim().toLowerCase())
  return { state: judge(states, ends), name: '', ends, registrar: line('registrar name|registrar organization|registrar|sponsoring registrar|current registrar').slice(0, 80) }
}

/** { status, data }; the status is 0 when there was no answer */
async function download(url: string): Promise<Answer> {
  try {
    const answer = await fetch(url, { headers, signal: AbortSignal.timeout(PATIENCE) })
    return { status: answer.status, data: answer.status === 200 ? await answer.json() : null }
  } catch {
    return { status: 0, data: null }
  }
}

/** One question to a WHOIS server; null when it does not answer */
async function ask(server: string, question: string): Promise<string | null> {
  return new Promise((done) => {
    const parts: Buffer[] = []
    let size = 0
    const line = connect({ host: server, port: 43, timeout: PATIENCE }, () => line.write(`${question}\r\n`))
    line.on('data', (part: Buffer) => { parts.push(part); size += part.length; if (size > 200000) line.destroy(); })
    line.on('timeout', () => line.destroy())
    line.on('error', () => {})
    line.on('close', () => done(size ? Buffer.concat(parts).toString('utf8') : null))
  })
}

/** Whether the name, or the two or three last parts of it, has name servers of its own */
async function delegated(name: string): Promise<boolean> {
  const parts = name.split('.')
  for (let take = Math.min(parts.length, 3); take >= 2; take--) {
    try { if ((await resolveNs(parts.slice(-take).join('.'))).length) return true; } catch {
 // no such name
 }
  }
  return false
}
