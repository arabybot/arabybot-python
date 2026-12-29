// What goes to ArabyBot and what comes back. Nothing in here knows about Companion.

const API = 'https://app.arabybot.com/api/v1/messages/'
const PATIENCE = 20_000
const WAITS = [2_000, 6_000]
const MOST = 20

export type Letter =
	| { kind: 'text'; text: string }
	| { kind: 'template'; template: string; language: string; variables: string[] }

export type Answer = {
	/** sent: WhatsApp took it. unsure: it was handed over, WhatsApp has not confirmed. failed: it did not go out. */
	result: 'sent' | 'unsure' | 'failed'
	reason: string
	/** The send key itself was refused, so no other message will go out either. */
	refused: boolean
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>
type Tools = { fetch?: Fetch; waits?: number[]; signal?: AbortSignal }

export function looksLikeKey(key: string): boolean {
	return /^abk_[A-Za-z0-9_-]+$/.test(key)
}

/** "+20 100 123 4567, 00966501234567" becomes two numbers in the form WhatsApp wants. What cannot be a number comes back in `wrong`. */
export function readNumbers(written: string): { numbers: string[]; wrong: string[] } {
	const numbers = new Set<string>()
	const wrong: string[] = []
	for (const part of written.split(/[,;،؛\n]+/)) {
		const one = part.trim()
		if (!one) continue
		const digits = westernDigits(one).replace(/\D/g, '').replace(/^00/, '')
		// A leading zero means the number was written without its country code.
		if (/^[1-9]\d{7,14}$/.test(digits)) numbers.add(digits)
		else wrong.push(one)
	}
	return { numbers: [...numbers].slice(0, MOST), wrong }
}

function westernDigits(text: string): string {
	return text.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15))
}

/** WhatsApp refuses line breaks, tabs, long runs of spaces and empty text inside a template's variable. */
export function templateValue(value: string): string {
	const flat = value
		.trim()
		.replace(/\s*[\r\n]+\s*/g, '; ')
		.replace(/\s+/g, ' ')
	const letters = Array.from(flat)
	return letters.length > 600 ? `${letters.slice(0, 599).join('')}…` : flat || '-'
}

/** The fields up to the last one that was filled in: a template with two variables gets two, not five. */
export function templateValues(fields: string[]): string[] {
	let count = fields.length
	while (count > 0 && !fields[count - 1].trim()) count--
	return fields.slice(0, count).map(templateValue)
}

/**
 * Sends one message to one number. The reference stays the same when it tries again,
 * and ArabyBot never sends the same reference twice.
 */
export async function send(
	key: string,
	to: string,
	from: string,
	letter: Letter,
	reference: string,
	tools: Tools = {},
): Promise<Answer> {
	const { kind, ...content } = letter
	const body: Record<string, unknown> = { to, reference, ...content }
	if (from) body.from = from
	const waits = tools.waits ?? WAITS
	let last: Answer = failed('ArabyBot did not answer')

	for (let attempt = 0; ; attempt++) {
		const answer = await once(key, API + kind, body, tools)
		if (!answer.again) return answer
		last = answer
		if (attempt >= waits.length || tools.signal?.aborted) return last
		await pause(waits[attempt], tools.signal)
		if (tools.signal?.aborted) return last
	}
}

async function once(
	key: string,
	url: string,
	body: Record<string, unknown>,
	tools: Tools,
): Promise<Answer & { again: boolean }> {
	const limit = AbortSignal.timeout(PATIENCE)
	let response: Response
	try {
		response = await (tools.fetch ?? fetch)(url, {
			method: 'POST',
			headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
			body: JSON.stringify(body),
			redirect: 'error',
			signal: tools.signal ? AbortSignal.any([tools.signal, limit]) : limit,
		})
	} catch {
		return { ...failed('ArabyBot could not be reached'), again: true }
	}
	if (response.status === 200) return { result: 'sent', reason: '', refused: false, again: false }
	if (response.status === 202) {
		// It may have arrived, so it must not go again.
		return { result: 'unsure', reason: 'WhatsApp has not confirmed yet', refused: false, again: false }
	}
	const said = (await response.json().catch(() => null)) as { error_code?: unknown; message_en?: unknown } | null
	const code = typeof said?.error_code === 'string' ? said.error_code : ''
	const text = typeof said?.message_en === 'string' ? said.message_en : ''
	const reason = [code, text].filter(Boolean).join(': ') || `ArabyBot answered ${response.status}`
	return {
		result: 'failed',
		reason,
		refused: response.status === 401 || response.status === 403,
		again: response.status === 429 || response.status >= 500,
	}
}

function failed(reason: string): Answer {
	return { result: 'failed', reason, refused: false }
}

async function pause(time: number, signal?: AbortSignal): Promise<void> {
	return new Promise((done) => {
		const timer = setTimeout(finish, time)
		function finish(): void {
			clearTimeout(timer)
			signal?.removeEventListener('abort', finish)
			done()
		}
		signal?.addEventListener('abort', finish)
	})
}
