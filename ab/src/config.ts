import type { SomeCompanionConfigField } from '@companion-module/base'

export type ModuleConfig = {
	to: string
	from: string
}

export type ModuleSecrets = {
	key: string
}

export function GetConfigFields(): SomeCompanionConfigField[] {
	return [
		{
			type: 'static-text',
			id: 'about',
			width: 12,
			label: 'What you need',
			value:
				'A WhatsApp Business number connected to ArabyBot, and a send key. In ArabyBot open Developer tools and create a send key. The help page has the steps.',
		},
		{
			type: 'secret-text',
			id: 'key',
			label: 'Send key (starts with abk_)',
			width: 12,
		},
		{
			type: 'textinput',
			id: 'to',
			label: 'Usual recipients',
			tooltip: 'With the country code. Separate several with commas. Every action can name others.',
			width: 6,
			default: '',
		},
		{
			type: 'textinput',
			id: 'from',
			label: 'Send from (only if you have several numbers)',
			tooltip:
				'One of your own WhatsApp numbers in ArabyBot, with the country code. Leave it empty to use the main one.',
			width: 6,
			default: '',
		},
	]
}
