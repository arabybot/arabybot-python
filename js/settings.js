/**
 * SPDX-FileCopyrightText: 2026 ArabyBot
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
document.addEventListener('DOMContentLoaded', () => {
	'use strict'

	/** Sends a request to the app and writes its answer under the form. */
	async function ask(form, method, path, body) {
		const note = form.querySelector('.nw-answer')
		const buttons = form.querySelectorAll('button')
		buttons.forEach((button) => { button.disabled = true })
		note.className = 'nw-answer'
		note.textContent = '…'

		try {
			const response = await fetch(OC.generateUrl('/apps/notifications_whatsapp' + path), {
				method,
				headers: { 'Content-Type': 'application/json', Accept: 'application/json', requesttoken: OC.requestToken },
				body: body === undefined ? undefined : JSON.stringify(body),
			})

			if (!response.ok) {
				throw new Error(response.status === 429 ? '429' : 'HTTP ' + response.status)
			}

			const answer = await response.json()
			note.classList.add(answer.good ? 'nw-good' : 'nw-bad')
			note.textContent = answer.text

			return answer.good
		} catch (error) {
			note.classList.add('nw-bad')
			note.textContent = error.message === '429'
				? t('notifications_whatsapp', 'Too many tries. Wait an hour, then try again.')
				: t('notifications_whatsapp', 'Something went wrong. Reload the page and try again.')

			return false
		} finally {
			buttons.forEach((button) => { button.disabled = false })
		}
	}

	const admin = document.getElementById('nw-admin')

	admin?.addEventListener('submit', async (event) => {
		event.preventDefault()
		const fields = Object.fromEntries(new FormData(admin))
		await ask(admin, 'PUT', '/settings', { ...fields, messagesADay: Number(fields.messagesADay) || 50 })
		admin.elements.key.value = ''
	})
	document.getElementById('nw-test')?.addEventListener('click', () => ask(admin, 'POST', '/settings/test'))

	const number = document.getElementById('nw-number')

	number?.addEventListener('submit', (event) => {
		event.preventDefault()
		ask(number, 'POST', '/number', { phone: number.elements.phone.value })
	})
	document.getElementById('nw-forget')?.addEventListener('click', async () => {
		if (await ask(number, 'DELETE', '/number')) {
			number.elements.phone.value = ''
			number.querySelector('.nw-state')?.remove()
			document.getElementById('nw-forget').remove()
			document.getElementById('nw-sources')?.remove()
		}
	})

	const sources = document.getElementById('nw-sources')

	sources?.addEventListener('change', () => ask(sources, 'PUT', '/sources', { on: new FormData(sources).getAll('on') }))
})
