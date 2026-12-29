import type ModuleInstance from './main.js'
import { which } from './feedbacks.js'

export type ActionsSchema = {
	look: {
		options: {
			domain: string
		}
	}
}

export function UpdateActions(self: ModuleInstance): void {
	self.setActionDefinitions({
		look: {
			name: 'Look now',
			description:
				'The module looks twice a day by itself. A name that was looked at in the last minute is left alone.',
			options: [which(self, 'All of them')],
			callback: ({ options }) => self.lookNow(options.domain),
		},
	})
}
