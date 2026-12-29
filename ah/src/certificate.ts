// When the certificate of a site ends, seen the way a browser sees it.
import { connect } from 'node:tls'

export type Certificate = { state: 'ok' | 'expired' | 'name' | 'untrusted' | 'silent'; ends: number; issuer: string }

const PATIENCE = 15000

/** { state: ok, expired, name (made for another site), untrusted, silent; ends: a time or 0; issuer } */
export async function certificate(host: string, port = 443): Promise<Certificate> {
	return new Promise((done) => {
		let given = false
		const say = (answer: Partial<Certificate> & { state: Certificate['state'] }): void => {
			if (given) return
			given = true
			line.destroy()
			done({ ends: 0, issuer: '', ...answer })
		}
		// The line is opened even when the certificate is bad: its date is the very thing to show. Nothing is sent over it.
		const line = connect({ host, port, servername: host, rejectUnauthorized: false, timeout: PATIENCE }, () => {
			const found = line.getPeerCertificate()
			const ends = Date.parse(found?.valid_to ?? '') || 0
			const wrong = String((line.authorizationError as { code?: string } | null)?.code ?? line.authorizationError ?? '')
			const state = !ends
				? 'silent'
				: ends < Date.now()
					? 'expired'
					: line.authorized
						? 'ok'
						: /ALTNAME/.test(wrong)
							? 'name'
							: 'untrusted'
			say({ state, ends, issuer: String(found?.issuer?.O ?? found?.issuer?.CN ?? '').slice(0, 80) })
		})
		line.on('timeout', () => say({ state: 'silent' }))
		line.on('error', () => say({ state: 'silent' }))
	})
}
