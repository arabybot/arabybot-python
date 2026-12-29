import { InstanceBase, InstanceStatus, type SomeCompanionConfigField } from '@companion-module/base'
import { UpdateActions, type ActionsSchema } from './actions.js'
import { certificate } from './certificate.js'
import { GetConfigFields, MOST, type ModuleConfig } from './config.js'
import { UpdateFeedbacks, type FeedbacksSchema } from './feedbacks.js'
import { ascii, list } from './names.js'
import { UpdatePresets } from './presets.js'
import { Registries } from './registry.js'
import { UpgradeScripts } from './upgrades.js'
import { UpdateVariableDefinitions, UpdateVariables, type VariablesSchema } from './variables.js'
import { again, keep, start, type Known } from './watch.js'

export type ModuleSchema = {
	config: ModuleConfig
	secrets: undefined
	actions: ActionsSchema
	feedbacks: FeedbacksSchema
	variables: VariablesSchema
}

export { UpgradeScripts }

const MINUTE = 60_000

export default class ModuleInstance extends InstanceBase<ModuleSchema> {
	/** Every name in the settings, under the form registries know it by */
	watched = new Map<string, Known>()
	certificates = true

	#registries = new Registries()
	#clock: NodeJS.Timeout | undefined
	#busy = false
	#closed = false
	#asked = new Map<string, number>()

	async init(config: ModuleConfig): Promise<void> {
		await this.configUpdated(config)
		// Every ten minutes: the days go down by themselves, and whatever is due is looked up.
		this.#clock = setInterval(() => this.#turn(), 10 * MINUTE)
	}

	async destroy(): Promise<void> {
		this.#closed = true
		clearInterval(this.#clock)
	}

	async configUpdated(config: ModuleConfig): Promise<void> {
		const names = list(config.domains ?? '')
		// What is known stays known when only another name was added.
		this.watched = new Map(
			names.slice(0, MOST).map((name) => [ascii(name), { ...(this.watched.get(ascii(name)) ?? start(name)), name }]),
		)
		this.certificates = config.certificates ?? true
		if (names.length > MOST) this.log('warn', `Only the first ${MOST} domains are watched`)

		UpdateVariableDefinitions(this)
		UpdateActions(this)
		UpdateFeedbacks(this)
		UpdatePresets(this)
		if (names.length) this.updateStatus(InstanceStatus.Connecting)
		else this.updateStatus(InstanceStatus.BadConfig, 'Write at least one domain in the settings')
		this.#turn()
	}

	getConfigFields(): SomeCompanionConfigField[] {
		return GetConfigFields()
	}

	/** The names an option means: all of them, or the one that was written */
	named(domain: string): Known[] {
		if (domain === 'all') return [...this.watched.values()]
		const known = this.watched.get(ascii(domain.trim().toLowerCase()))
		return known ? [known] : []
	}

	lookNow(domain: string): void {
		const now = Date.now()
		const names = this.named(domain)
		if (!names.length) this.log('warn', `${domain} is not in the settings of the connection`)
		for (const known of names) {
			if (now - (this.#asked.get(ascii(known.name)) ?? 0) < MINUTE) continue
			known.domainNext = 0
			known.certificateNext = 0
		}
		this.#turn()
	}

	#show(): void {
		UpdateVariables(this)
		this.checkFeedbacks('ends_soon', 'trouble')
	}

	#turn(): void {
		this.#show()
		this.#look().catch((error) => {
			this.log('error', `Unexpected: ${error instanceof Error ? error.message : String(error)}`)
		})
	}

	/** One name after the other. Registries slow down who asks too fast. */
	async #look(): Promise<void> {
		if (this.#busy) return
		this.#busy = true
		try {
			for (let known = this.#due(); known && !this.#closed; known = this.#due()) await this.#one(known)
		} finally {
			this.#busy = false
		}
		if (!this.#closed && this.watched.size) this.#judge()
	}

	#due(): Known | undefined {
		const now = Date.now()
		return [...this.watched.values()].find(
			(known) => known.domainNext <= now || (this.certificates && known.certificateNext <= now),
		)
	}

	async #one(known: Known): Promise<void> {
		const name = ascii(known.name)
		const now = Date.now()
		this.#asked.set(name, now)
		let answered = false
		if (known.domainNext <= now) {
			const found = await this.#registries.read(name)
			answered ||= found.state !== 'silent'
			known.domain = keep(known.domain, found)
			known.domainNext = again(found.state)
			this.log('debug', `${known.name}: ${found.state} ${found.registrar}`)
		}
		if (this.certificates && known.certificateNext <= now && !this.#closed) {
			const found = await certificate(name)
			answered ||= found.state !== 'silent'
			known.certificate = keep(known.certificate, found)
			known.certificateNext = again(found.state)
			this.log('debug', `${known.name}: certificate ${found.state} ${found.issuer}`)
		}
		known.answered = answered
		if (!this.#closed) this.#show()
	}

	/** Only when nobody at all answers is the connection itself to blame. */
	#judge(): void {
		if ([...this.watched.values()].some((known) => known.answered)) this.updateStatus(InstanceStatus.Ok)
		else this.updateStatus(InstanceStatus.ConnectionFailure, 'No registry answers. Is this computer online?')
	}
}
