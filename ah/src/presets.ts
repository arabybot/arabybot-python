import type { CompanionPresetDefinitions, CompanionPresetSection } from '@companion-module/base'
import type ModuleInstance from './main.js'
import type { ModuleSchema } from './main.js'
import { variable } from './watch.js'

type Simple = Extract<CompanionPresetDefinitions<ModuleSchema>[string], { type: 'simple' }>

export function UpdatePresets(self: ModuleInstance): void {
	const presets: CompanionPresetDefinitions<ModuleSchema> = {
		next: button(
			'What ends first',
			'$(arabyhost-domain-expiry:next_name)\\n$(arabyhost-domain-expiry:next_days) days',
			'all',
			'both',
		),
	}
	const domains: string[] = []
	const certificates: string[] = []
	for (const { name } of self.watched.values()) {
		const id = variable(name)
		presets[`${id}_domain`] = button(
			`${name}: the domain`,
			`${name}\\n$(arabyhost-domain-expiry:${id}_days) days`,
			name,
			'domain',
		)
		domains.push(`${id}_domain`)
		if (!self.certificates) continue
		presets[`${id}_certificate`] = button(
			`${name}: the certificate`,
			`${name}\\nTLS $(arabyhost-domain-expiry:${id}_certificate_days) days`,
			name,
			'certificate',
		)
		certificates.push(`${id}_certificate`)
	}

	const structure: CompanionPresetSection<ModuleSchema>[] = [
		{
			id: 'expiry',
			name: 'Days left',
			definitions: [
				{
					id: 'first',
					name: 'All together',
					description: 'Orange when the end is 30 days away, red when something is wrong. Press to look now.',
					type: 'simple',
					presets: ['next'],
				},
				...(domains.length ? [group('domains', 'Domains', domains)] : []),
				...(certificates.length ? [group('certificates', 'Certificates', certificates)] : []),
			],
		},
	]
	self.setPresetDefinitions(structure, presets)
}

function group(
	id: string,
	name: string,
	presets: string[],
): { id: string; name: string; type: 'simple'; presets: string[] } {
	return { id, name, type: 'simple', presets }
}

function button(name: string, text: string, domain: string, what: string): Simple {
	return {
		type: 'simple',
		name,
		style: { text, size: 'auto', color: 0xffffff, bgcolor: 0x000000 },
		steps: [{ down: [{ actionId: 'look', options: { domain } }], up: [] }],
		feedbacks: [
			{ feedbackId: 'ends_soon', options: { domain, what, days: 30 }, style: { bgcolor: 0xd97a00, color: 0x000000 } },
			{ feedbackId: 'trouble', options: { domain, what }, style: { bgcolor: 0xc01818, color: 0xffffff } },
		],
	}
}
