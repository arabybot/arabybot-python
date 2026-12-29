import type { CompanionInputFieldDropdown } from '@companion-module/base'
import type ModuleInstance from './main.js'
import type { State } from './main.js'

type Options = { whose: string }

export type FeedbacksSchema = {
	sending: { type: 'boolean'; options: Options }
	sent: { type: 'boolean'; options: Options & { seconds: number } }
	failed: { type: 'boolean'; options: Options }
}

const whose: CompanionInputFieldDropdown<'whose', string> = {
	id: 'whose',
	type: 'dropdown',
	label: 'Which message',
	default: 'button',
	choices: [
		{ id: 'button', label: 'The last one from this button' },
		{ id: 'any', label: 'The last one from any button' },
	],
}

export function UpdateFeedbacks(self: ModuleInstance): void {
	const last = (controlId: string, options: Options): State | undefined =>
		self.states.get(options.whose === 'any' ? '' : controlId)

	self.setFeedbackDefinitions({
		sending: {
			name: 'Message is on its way',
			type: 'boolean',
			defaultStyle: { bgcolor: 0xd9a400, color: 0x000000 },
			options: [whose],
			callback: ({ controlId, options }) => last(controlId, options)?.result === 'sending',
		},
		sent: {
			name: 'Message was sent',
			description: 'True for a while after WhatsApp took the message.',
			type: 'boolean',
			defaultStyle: { bgcolor: 0x0b7a3e, color: 0xffffff },
			options: [
				whose,
				{ id: 'seconds', type: 'number', label: 'For how many seconds', default: 10, min: 1, max: 86_400 },
			],
			callback: ({ controlId, options }) => {
				const state = last(controlId, options)
				if (state?.result !== 'sent') return false
				const left = state.at + options.seconds * 1000 - Date.now()
				if (left <= 0) return false
				self.lookAgain(left)
				return true
			},
		},
		failed: {
			name: 'Message was not sent',
			description: 'Stays true until the next message. The variable last_error says why.',
			type: 'boolean',
			defaultStyle: { bgcolor: 0xc01818, color: 0xffffff },
			options: [whose],
			callback: ({ controlId, options }) => last(controlId, options)?.result === 'failed',
		},
	})
}
