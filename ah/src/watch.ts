// What is known about every name, and when to ask again. Nothing in here knows about Companion.
import type { Certificate } from './certificate.js'
import type { Found } from './registry.js'
import { ascii } from './names.js'

const DAY = 86_400_000
const HOUR = 3_600_000

export type Known = {
	/** As the user wrote it */
	name: string
	domain?: Found
	domainNext: number
	certificate?: Certificate
	certificateNext: number
	/** Whether anybody answered the last time */
	answered?: boolean
}
export type What = 'domain' | 'certificate'
export type Next = { name: string; what: What; days: number; ends: number }

export function start(name: string): Known {
	return { name, domainNext: 0, certificateNext: 0 }
}

/** Whole days until a moment; the last day is 0, and below 0 it is over. */
export function days(ends: number, now = Date.now()): number | undefined {
	return ends ? Math.floor((ends - now) / DAY) : undefined
}

export function date(ends: number): string {
	return ends ? new Date(ends).toISOString().slice(0, 10) : ''
}

/** A name for a variable: shop.example.com becomes shop_example_com. Host names have no underscore, so two never meet. */
export function variable(name: string): string {
	return ascii(name).replaceAll('.', '_')
}

/** Good news is asked for again twice a day, no answer after an hour. */
export function again(state: string, now = Date.now()): number {
	return now + (state === 'silent' ? HOUR : 12 * HOUR)
}

/** A registry that is silent today does not make yesterday's date wrong. */
export function keep<T extends { state: string; ends: number }>(before: T | undefined, found: T): T {
	return found.state === 'silent' && before?.ends ? before : found
}

const DOMAIN: Record<Found['state'], string> = {
	ok: 'ok',
	expired: 'expired',
	hold: 'on hold',
	redemption: 'in redemption',
	deleted: 'about to be deleted',
	none: 'no public date',
	free: 'not registered',
	silent: 'no answer',
}
const CERTIFICATE: Record<Certificate['state'], string> = {
	ok: 'ok',
	expired: 'expired',
	name: 'for another site',
	untrusted: 'not trusted',
	silent: 'no answer',
}

export function words(what: What, known: Known, now = Date.now()): string {
	const one = what === 'domain' ? known.domain : known.certificate
	if (!one) return 'waiting'
	if (one.state === 'ok' && one.ends < now) return 'expired'
	return what === 'domain' ? DOMAIN[one.state as Found['state']] : CERTIFICATE[one.state as Certificate['state']]
}

/** Something is wrong now, whatever the date says. No answer and no public date are not trouble. */
export function trouble(what: What, known: Known, now = Date.now()): boolean {
	return !['waiting', 'ok', 'no public date', 'no answer'].includes(words(what, known, now))
}

export function left(what: What, known: Known, now = Date.now()): number | undefined {
	return days((what === 'domain' ? known.domain?.ends : known.certificate?.ends) ?? 0, now)
}

/** What ends first among all names */
export function first(all: Iterable<Known>, now = Date.now()): Next | undefined {
	let soonest: Next | undefined
	for (const known of all) {
		for (const what of ['domain', 'certificate'] as const) {
			const ends = (what === 'domain' ? known.domain?.ends : known.certificate?.ends) ?? 0
			if (ends && (!soonest || ends < soonest.ends)) {
				soonest = { name: known.name, what, ends, days: days(ends, now) ?? 0 }
			}
		}
	}
	return soonest
}
