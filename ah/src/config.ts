import type { SomeCompanionConfigField } from '@companion-module/base'

export type ModuleConfig = {
	domains: string
	certificates: boolean
}

export const MOST = 50

export function GetConfigFields(): SomeCompanionConfigField[] {
	return [
		{
			type: 'textinput',
			id: 'domains',
			label: `Domains, one on each line (up to ${MOST})`,
			tooltip: 'example.com, or shop.example.com when that is where the website is',
			width: 12,
			default: '',
			multiline: true,
		},
		{
			type: 'checkbox',
			id: 'certificates',
			label: 'Also look at the certificate of the website',
			tooltip: 'Opens one connection to port 443 of each name, twice a day',
			width: 12,
			default: true,
		},
	]
}
