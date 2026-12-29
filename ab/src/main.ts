import { randomUUID } from 'node:crypto'
import { InstanceBase, InstanceStatus, type SomeCompanionConfigField } from '@companion-module/base'
import { UpdateActions, type ActionsSchema } from './actions.js'
import { GetConfigFields, type ModuleConfig, type ModuleSecrets } from './config.js'
import { UpdateFeedbacks, type FeedbacksSchema } from './feedbacks.js'
import { looksLikeKey, readNumbers, send, type Answer, type Letter } from './message.js'
import { UpdatePresets } from './presets.js'
import { UpgradeScripts } from './upgrades.js'
import { UpdateVariableDefinitions, type VariablesSchema } from './variables.js'

export type ModuleSchema = {
	config: ModuleConfig
	secrets: ModuleSecrets
	actions: ActionsSchema
	feedbacks: FeedbacksSchema
	variables: VariablesSchema
}

export type State = { result: 'sending' | Answer['result']; at: number }

export { UpgradeScripts }

export default class ModuleInstance extends InstanceBase<ModuleSchema> {
	/** The last message of every button, and under the empty name the last one of all */
	readonly states = new Map<string, State>()

	#config: ModuleConfig = { to: '', from: '' }
	#key = ''
	#counts = { sent: 0, failed: 0 }
	#alarm: { at: number; timer: NodeJS.Timeout } | undefined
	#stop = new AbortController()

	async init(config: ModuleConfig, _isFirstInit: boolean, secrets: ModuleSecrets): Promise<void> {
		UpdateActions(this)
		UpdateFeedbacks(this)
		UpdatePresets(this)
		UpdateVariableDefinitions(this)
		this.setVariableValues({ last_result: '', last_error: '', last_time: '', ...this.#counts })
		await this.configUpdated(config, secrets)
	}

	async destroy(): Promise<void> {
		this.#stop.abort()
		clearTimeout(this.#alarm?.timer)
	}

	async configUpdated(config: ModuleConfig, secrets: ModuleSecrets): Promise<void> {
		this.#config = config
		this.#key = secrets?.key?.trim() ?? ''
		if (!this.#key) this.updateStatus(InstanceStatus.BadConfig, 'The send key is missing')
		else if (!looksLikeKey(this.#key)) this.updateStatus(InstanceStatus.BadConfig, 'A send key starts with abk_')
		else this.updateStatus(InstanceStatus.Ok)
	}

	getConfigFields(): SomeCompanionConfigField[] {
		return GetConfigFields()
	}

	/** Starts sending and returns at once, so that the other actions of the button do not wait for WhatsApp. */
	send(controlId: string, to: string, letter: Letter): void {
		if (!looksLikeKey(this.#key)) {
			this.refuse(controlId, 'There is no send key in the settings of the connection')
			return
		}
		const { numbers, wrong } = readNumbers(to.trim() ? to : (this.#config.to ?? ''))
		if (wrong.length) this.log('warn', `Left out, a number needs its country code: ${wrong.map(short).join(', ')}`)
		if (!numbers.length) {
			this.refuse(controlId, 'There is nobody to send to. Write numbers with their country code')
			return
		}
		this.#show(controlId, { result: 'sending', at: Date.now() }, '')
		this.#deliver(controlId, numbers, letter).catch((error) => {
			this.log('error', `Unexpected: ${error instanceof Error ? error.message : String(error)}`)
		})
	}

	/** A message that cannot even start */
	refuse(controlId: string, reason: string): void {
		this.#counts.failed++
		this.log('error', `Not sent: ${reason}`)
		this.#show(controlId, { result: 'failed', at: Date.now() }, reason)
	}

	/** The green of a sent message ends by itself. One alarm is enough: when it rings, whoever is still green sets the next. */
	lookAgain(after: number): void {
		const at = Date.now() + after
		if (this.#alarm && this.#alarm.at <= at) return
		clearTimeout(this.#alarm?.timer)
		const timer = setTimeout(() => {
			this.#alarm = undefined
			this.checkFeedbacks('sent')
		}, after + 50)
		this.#alarm = { at, timer }
	}

	async #deliver(controlId: string, numbers: string[], letter: Letter): Promise<void> {
		const press = randomUUID()
		const from = readNumbers(this.#config.from ?? '').numbers[0] ?? ''
		let worst: Answer = { result: 'sent', reason: '', refused: false }

		for (const number of numbers) {
			const answer = await send(this.#key, number, from, letter, `companion-${press}-${number}`, {
				signal: this.#stop.signal,
			})
			if (this.#stop.signal.aborted) return
			if (answer.result === 'failed') {
				this.#counts.failed++
				this.log('error', `Not sent to ${short(number)}: ${answer.reason}`)
				worst = answer
			} else {
				this.#counts.sent++
				this.log('info', `${answer.result === 'sent' ? 'Sent' : 'Handed over, not confirmed yet,'} to ${short(number)}`)
				if (answer.result === 'unsure' && worst.result === 'sent') worst = answer
			}
			if (answer.refused) {
				this.updateStatus(InstanceStatus.AuthenticationFailure, answer.reason)
				break
			}
			if (answer.result !== 'failed') this.updateStatus(InstanceStatus.Ok)
		}
		this.#show(controlId, { result: worst.result, at: Date.now() }, worst.reason)
	}

	#show(controlId: string, state: State, error: string): void {
		this.states.set(controlId, state)
		this.states.set('', state)
		this.setVariableValues({
			last_result: state.result,
			last_error: error,
			...(state.result === 'sending' ? {} : { last_time: new Date(state.at).toTimeString().slice(0, 8) }),
			...this.#counts,
		})
		this.checkFeedbacks('sending', 'sent', 'failed')
	}
}

/** Enough to recognise a number in the log without writing it down */
function short(number: string): string {
	return number.length > 7 ? `${number.slice(0, 4)}...${number.slice(-2)}` : number
}
