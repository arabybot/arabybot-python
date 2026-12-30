// The built module against a small stand-in for Companion and for the registries. Nothing leaves this computer.
import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { setTimeout as pause } from 'node:timers/promises'

// @ts-ignore: built by "yarn build"
const { default: Module } = await import('../dist/main.js')
const DAY = 86_400_000
const real = globalThis.fetch
let ends: Record<string, number> = {}
let asked: string[] = []
let online = true
globalThis.fetch = (async (url: string) => {
	if (!online) throw new Error('offline')
	if (url.includes('data.iana.org')) return Response.json({ services: [[['com'], ['https://rdap.example/']]] })
	const name = url.split('/').at(-1) ?? ''
	asked.push(name)
	if (!ends[name]) return new Response('', { status: 404 })
	return Response.json({
		objectClassName: 'domain',
		events: [{ eventAction: 'expiration', eventDate: new Date(Date.now() + ends[name] * DAY + 60_000).toISOString() }],
	})
}) as typeof fetch
after(() => {
	globalThis.fetch = real
})
beforeEach(() => {
	ends = { 'soon.com': 12, 'later.com': 300 }
	asked = []
	online = true
})

function companion(): any {
	const host: any = { status: [], values: {}, checked: [], logs: [] }
	host.context = {
		_isInstanceContext: true,
		id: 'x',
		label: 'domains',
		upgradeScripts: [],
		saveConfig() {},
		updateStatus: (state: string, message: string) => host.status.push([state, message]),
		setActionDefinitions: (actions: any) => (host.actions = actions),
		setFeedbackDefinitions: (feedbacks: any) => (host.feedbacks = feedbacks),
		setPresetDefinitions: (structure: any, presets: any) => Object.assign(host, { structure, presets }),
		setVariableDefinitions: (variables: any) => (host.variables = variables),
		setVariableValues: (values: any) => Object.assign(host.values, values),
		checkFeedbacks: (types: string[]) => host.checked.push(...types),
	}
	host.look = (id: string, options: any) =>
		host.feedbacks[id].callback({ id: 'f', feedbackId: id, controlId: 'b', options, type: 'boolean' }, {})
	return host
}

async function settled(host: any): Promise<void> {
	for (let n = 0; n < 200 && ['connecting', undefined].includes(host.status.at(-1)?.[0]); n++) await pause(50)
}

async function start(domains: string, certificates = false): Promise<any> {
	const host = companion()
	host.module = new Module(host.context)
	await host.module.init({ domains, certificates }, true, undefined)
	await settled(host)
	return host
}

test('days, dates and what ends first', async () => {
	const host = await start('later.com\nwww.soon.com')
	assert.equal(host.status.at(-1)[0], 'ok')
	assert.equal(host.values.www_soon_com_days, 12)
	assert.match(host.values.later_com_ends, /^\d{4}-\d\d-\d\d$/)
	assert.deepEqual(
		[host.values.next_name, host.values.next_what, host.values.next_days],
		['www.soon.com', 'domain', 12],
	)
	for (const id of Object.keys(host.values)) assert.ok(host.variables[id], id)
	assert.ok(host.look('ends_soon', { domain: 'all', what: 'both', days: 30 }))
	assert.ok(!host.look('ends_soon', { domain: 'all', what: 'both', days: 11 }))
	assert.ok(!host.look('ends_soon', { domain: 'later.com', what: 'both', days: 30 }))
	assert.ok(!host.look('ends_soon', { domain: 'all', what: 'certificate', days: 30 }))
	assert.ok(!host.look('trouble', { domain: 'all', what: 'both' }))
	await host.module.destroy()
})

test('changing the list keeps what is known and does not ask again', async () => {
	const host = await start('soon.com')
	asked = []
	await host.module.configUpdated({ domains: 'soon.com later.com', certificates: false })
	await settled(host)
	assert.deepEqual(asked, ['later.com'])
	assert.equal(host.values.soon_com_days, 12)
	assert.ok(host.presets.later_com_domain)
	asked = []
	host.actions.look.callback({ options: { domain: 'all' } }, {})
	await pause(700)
	assert.deepEqual(asked, [], 'looked at a moment ago')
	await host.module.destroy()
})

test('no domain, no internet', async () => {
	const empty = await start('  ')
	assert.equal(empty.status.at(-1)[0], 'bad_config')
	await empty.module.destroy()
	online = false
	const host = await start('soon.com')
	assert.equal(host.status.at(-1)[0], 'connection_failure')
	assert.equal(host.values.soon_com_days, '?')
	assert.equal(host.values.soon_com_state, 'no answer')
	await host.module.destroy()
})

test('presets name only what exists', async () => {
	const host = await start('soon.com', true)
	const listed = host.structure.flatMap((section: any) => section.definitions.flatMap((group: any) => group.presets))
	assert.deepEqual(listed.sort(), Object.keys(host.presets).sort())
	for (const preset of Object.values<any>(host.presets)) {
		for (const feedback of preset.feedbacks) {
			const known = host.feedbacks[feedback.feedbackId].options.map((option: any) => option.id)
			assert.deepEqual(Object.keys(feedback.options).sort(), known.sort())
		}
		for (const [, name] of preset.style.text.matchAll(/\$\([^:]+:([^)]+)\)/g)) assert.ok(host.variables[name], name)
	}
	await host.module.destroy()
})
