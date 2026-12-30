import type { CompanionInputFieldDropdown } from '@companion-module/base'
import type ModuleInstance from './main.js'
import { left, trouble, type Known, type What } from './watch.js'

type Options = { domain: string; what: string }

export type FeedbacksSchema = {
	ends_soon: { type: 'boolean'; options: Options & { days: number } }
	trouble: { type: 'boolean'; options: Options }
}

/** The choice of a name. "all" is no domain, so it cannot be mistaken for one. */
export function which(self: ModuleInstance, all: string): CompanionInputFieldDropdown<'domain', string> {
	return {
		id: 'domain',
		type: 'dropdown',
		label: 'Domain',
		default: 'all',
		choices: [{ id: 'all', label: all }, ...[...self.watched.values()].map(({ name }) => ({ id: name, label: name }))],
		allowCustom: true,
	}
}

const what: CompanionInputFieldDropdown<'what', string> = {
	id: 'what',
	type: 'dropdown',
	label: 'What',
	default: 'both',
	choices: [
		{ id: 'both', label: 'Domain or certificate' },
		{ id: 'domain', label: 'The domain' },
		{ id: 'certificate', label: 'The certificate' },
	],
}

export function UpdateFeedbacks(self: ModuleInstance): void {
	const any = ({ domain, what }: Options, test: (one: What, known: Known) => boolean): boolean =>
		self
			.named(domain)
			.some((known) =>
				(['domain', 'certificate'] as const).some((one) => (what === 'both' || what === one) && test(one, known)),
			)

	self.setFeedbackDefinitions({
		ends_soon: {
			name: 'Ends soon',
			description: 'True when the end is that many days away or fewer.',
			type: 'boolean',
			defaultStyle: { bgcolor: 0xd97a00, color: 0x000000 },
			options: [
				which(self, 'Any of them'),
				what,
				{ id: 'days', type: 'number', label: 'Days before the end', default: 30, min: 0, max: 3650 },
			],
			callback: ({ options }) =>
				any(options, (one, known) => {
					const count = left(one, known)
					return count !== undefined && count <= options.days
				}),
		},
		trouble: {
			name: 'Something is wrong now',
			description:
				'The domain has expired, is on hold, about to be deleted or not registered; or the certificate has expired, is not trusted or belongs to another site.',
			type: 'boolean',
			defaultStyle: { bgcolor: 0xc01818, color: 0xffffff },
			options: [which(self, 'Any of them'), what],
			callback: ({ options }) => any(options, (one, known) => trouble(one, known)),
		},
	})
}
