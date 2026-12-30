import type { CompanionVariableDefinitions } from '@companion-module/base'
import type ModuleInstance from './main.js'
import { date, first, left, variable, words } from './watch.js'

// The list of domains decides the names: example_com_days, example_com_certificate_ends and so on.
export type VariablesSchema = Record<string, string | number | undefined>

export function UpdateVariableDefinitions(self: ModuleInstance): void {
	const variables: CompanionVariableDefinitions<VariablesSchema> = {
		next_name: { name: 'What ends first: the name' },
		next_what: { name: 'What ends first: domain or certificate' },
		next_days: { name: 'What ends first: days left' },
		next_ends: { name: 'What ends first: the date' },
	}
	for (const { name } of self.watched.values()) {
		const id = variable(name)
		variables[`${id}_days`] = { name: `${name}: days left` }
		variables[`${id}_ends`] = { name: `${name}: the date it ends` }
		variables[`${id}_state`] = { name: `${name}: ok, or what is wrong` }
		if (!self.certificates) continue
		variables[`${id}_certificate_days`] = { name: `${name}: days left for the certificate` }
		variables[`${id}_certificate_ends`] = { name: `${name}: the date the certificate ends` }
		variables[`${id}_certificate_state`] = { name: `${name}: certificate ok, or what is wrong` }
	}
	self.setVariableDefinitions(variables)
}

export function UpdateVariables(self: ModuleInstance): void {
	const now = Date.now()
	const next = first(self.watched.values(), now)
	const values: VariablesSchema = {
		next_name: next?.name ?? '',
		next_what: next?.what ?? '',
		next_days: next?.days ?? '',
		next_ends: date(next?.ends ?? 0),
	}
	for (const known of self.watched.values()) {
		const id = variable(known.name)
		values[`${id}_days`] = left('domain', known, now) ?? '?'
		values[`${id}_ends`] = date(known.domain?.ends ?? 0)
		values[`${id}_state`] = words('domain', known, now)
		if (!self.certificates) continue
		values[`${id}_certificate_days`] = left('certificate', known, now) ?? '?'
		values[`${id}_certificate_ends`] = date(known.certificate?.ends ?? 0)
		values[`${id}_certificate_state`] = words('certificate', known, now)
	}
	self.setVariableValues(values)
}
