import type ModuleInstance from './main.js'

export type VariablesSchema = {
	last_result: string
	last_error: string
	last_time: string
	sent: number
	failed: number
}

export function UpdateVariableDefinitions(self: ModuleInstance): void {
	self.setVariableDefinitions({
		last_result: { name: 'Last message: sending, sent, unsure or failed' },
		last_error: { name: 'Why the last message was not sent' },
		last_time: { name: 'When the last message ended, HH:MM:SS' },
		sent: { name: 'Messages sent since the connection started' },
		failed: { name: 'Messages that failed since the connection started' },
	})
}
