import type ModuleInstance from './main.js'
import type { ModuleSchema } from './main.js'
import type { CompanionPresetDefinitions, CompanionPresetSection } from '@companion-module/base'

export function UpdatePresets(self: ModuleInstance): void {
	const structure: CompanionPresetSection<ModuleSchema>[] = [
		{
			id: 'messages',
			name: 'Messages',
			definitions: [
				{
					id: 'send',
					name: 'Send',
					description: 'Yellow while the message is on its way, green when WhatsApp took it, red when it did not go out.',
					type: 'simple',
					presets: ['text', 'template'],
				},
				{
					id: 'watch',
					name: 'Watch',
					type: 'simple',
					presets: ['last'],
				},
			],
		},
	]

	const colours: Extract<CompanionPresetDefinitions<ModuleSchema>[string], { type: 'simple' }>['feedbacks'] = [
		{ feedbackId: 'sending', options: { whose: 'button' }, style: { bgcolor: 0xd9a400, color: 0x000000 } },
		{ feedbackId: 'sent', options: { whose: 'button', seconds: 10 }, style: { bgcolor: 0x0b7a3e, color: 0xffffff } },
		{ feedbackId: 'failed', options: { whose: 'button' }, style: { bgcolor: 0xc01818, color: 0xffffff } },
	]

	const presets: CompanionPresetDefinitions<ModuleSchema> = {
		text: {
			type: 'simple',
			name: 'Send a text',
			style: { text: 'Doors\\nopen', size: 'auto', color: 0xffffff, bgcolor: 0x000000 },
			steps: [{ down: [{ actionId: 'send_text', options: { to: '', text: 'Doors are open.' } }], up: [] }],
			feedbacks: colours,
		},
		template: {
			type: 'simple',
			name: 'Send an approved template',
			style: { text: 'Call\\ncrew', size: 'auto', color: 0xffffff, bgcolor: 0x000000 },
			steps: [
				{
					down: [
						{
							actionId: 'send_template',
							options: {
								to: '',
								template: '',
								language: 'en',
								value1: '',
								value2: '',
								value3: '',
								value4: '',
								value5: '',
							},
						},
					],
					up: [],
				},
			],
			feedbacks: colours,
		},
		last: {
			type: 'simple',
			name: 'The last message',
			style: {
				text: '$(arabybot-whatsapp:last_result)\\n$(arabybot-whatsapp:last_time)',
				size: 'auto',
				color: 0xffffff,
				bgcolor: 0x000000,
			},
			steps: [],
			feedbacks: [
				{ feedbackId: 'failed', options: { whose: 'any' }, style: { bgcolor: 0xc01818, color: 0xffffff } },
			],
		},
	}

	self.setPresetDefinitions(structure, presets)
}
