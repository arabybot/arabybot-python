import type ModuleInstance from './main.js'
import { templateValues } from './message.js'

export type ActionsSchema = {
	send_text: {
		options: {
			to: string
			text: string
		}
	}
	send_template: {
		options: {
			to: string
			template: string
			language: string
			value1: string
			value2: string
			value3: string
			value4: string
			value5: string
		}
	}
}

const recipients = {
	id: 'to',
	type: 'textinput',
	label: 'To',
	description: 'With the country code, several with commas. Empty: the usual recipients from the connection.',
	default: '',
	useVariables: true,
} as const

export function UpdateActions(self: ModuleInstance): void {
	self.setActionDefinitions({
		send_text: {
			name: 'Send a text',
			description:
				'Reaches people who wrote to your WhatsApp number in the last 24 hours. For everybody else use a template.',
			options: [
				recipients,
				{
					id: 'text',
					type: 'textinput',
					label: 'Text',
					default: '',
					useVariables: true,
					multiline: true,
				},
			],
			callback: ({ controlId, options }) => {
				const text = options.text.trim()
				if (!text) {
					self.refuse(controlId, 'The text is empty')
					return
				}
				self.send(controlId, options.to, { kind: 'text', text })
			},
		},
		send_template: {
			name: 'Send an approved template',
			description: 'Reaches everybody, also people who have not written to you.',
			options: [
				recipients,
				{
					id: 'template',
					type: 'textinput',
					label: 'Template name',
					default: '',
					useVariables: true,
				},
				{
					id: 'language',
					type: 'textinput',
					label: 'Template language',
					description: 'As WhatsApp writes it: en, en_US, ar',
					default: 'en',
					useVariables: true,
				},
				...([1, 2, 3, 4, 5] as const).map(
					(n) =>
						({
							id: `value${n}`,
							type: 'textinput',
							label: `Value for {{${n}}}`,
							default: '',
							useVariables: true,
						}) as const,
				),
			],
			callback: ({ controlId, options }) => {
				const template = options.template.trim()
				if (!template) {
					self.refuse(controlId, 'The template name is empty')
					return
				}
				const { value1, value2, value3, value4, value5 } = options
				self.send(controlId, options.to, {
					kind: 'template',
					template,
					language: options.language.trim() || 'en',
					variables: templateValues([value1, value2, value3, value4, value5]),
				})
			},
		},
	})
}
