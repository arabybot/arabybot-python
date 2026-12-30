// The built module against a small stand-in for Companion. Nothing leaves this computer.
import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { setTimeout as pause } from 'node:timers/promises'

// @ts-ignore: built by "yarn build"
const { default: Module } = await import('../dist/main.js')
const real = globalThis.fetch
const calls: any[] = []
let status = 200
let answer: unknown = {}
globalThis.fetch = (async (url: string, init: RequestInit) => {
	calls.push({ url, ...JSON.parse(String(init.body)) })
	return new Response(JSON.stringify(answer), { status })
}) as typeof fetch
after(() => {
	globalThis.fetch = real
})

function companion(): any {
	const host: any = { status: [], values: {}, checked: [], logs: [] }
	host.context = {
		_isInstanceContext: true,
		id: 'x',
		label: 'arabybot',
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
	host.press = async (id: string, options: any, controlId = 'button-1') => {
		await host.actions[id].callback({ id: 'a', actionId: id, controlId, surfaceId: undefined, options }, {})
		await pause(20)
	}
	host.look = (id: string, options: any, controlId = 'button-1') =>
		host.feedbacks[id].callback({ id: 'f', feedbackId: id, controlId, options, type: 'boolean' }, {})
	return host
}

async function start(config: any = {}, key = 'abk_test'): Promise<any> {
	const host = companion()
	host.module = new Module(host.context)
	await host.module.init({ to: '+20 100 123 4567', from: '', ...config }, true, { key })
	return host
}

beforeEach(() => {
	calls.length = 0
	status = 200
	answer = {}
})

test('without a key it says what is missing and sends nothing', async () => {
	const host = await start({}, '')
	assert.deepEqual(host.status.at(-1), ['bad_config', 'The send key is missing'])
	await host.press('send_text', { to: '', text: 'x' })
	assert.equal(calls.length, 0)
	assert.equal(host.values.last_result, 'failed')
	await host.module.configUpdated({ to: '', from: '' }, { key: ' abk_new ' })
	assert.equal(host.status.at(-1)[0], 'ok')
	await host.module.destroy()
})

test('a button sends, turns green for its time, and other buttons do not', async () => {
	const host = await start()
	await host.press('send_text', { to: '', text: ' Doors open ' })
	assert.equal(calls.length, 1)
	assert.equal(calls[0].to, '201001234567')
	assert.equal(calls[0].text, 'Doors open')
	assert.match(host.values.last_time, /^\d\d:\d\d:\d\d$/)
	assert.deepEqual([host.values.last_result, host.values.sent, host.values.failed], ['sent', 1, 0])
	assert.ok(host.look('sent', { whose: 'button', seconds: 1 }))
	assert.ok(host.look('sent', { whose: 'any', seconds: 1 }, 'button-2'))
	assert.ok(!host.look('sent', { whose: 'button', seconds: 1 }, 'button-2'))
	host.checked.length = 0
	await pause(1150)
	assert.deepEqual(host.checked, ['sent'], 'one alarm for all of them')
	assert.ok(!host.look('sent', { whose: 'button', seconds: 1 }))
	await host.module.destroy()
})

test('a failure is red, says why, and a refused key changes the status', async () => {
	const host = await start()
	status = 422
	answer = { error_code: 'template_missing', message_en: 'No such template' }
	const options = {
		to: '966501234567, 201001234567',
		template: 'call',
		language: '',
		value1: 'Sara',
		value2: '',
		value3: '',
		value4: '',
		value5: '',
	}
	await host.press('send_template', options)
	assert.equal(calls.length, 2)
	assert.deepEqual([calls[0].language, calls[0].variables], ['en', ['Sara']])
	assert.notEqual(calls[0].reference, calls[1].reference)
	assert.equal(host.values.last_error, 'template_missing: No such template')
	assert.ok(host.look('failed', { whose: 'button' }))
	assert.equal(host.status.at(-1)[0], 'ok')
	status = 401
	await host.press('send_template', options)
	assert.equal(calls.length, 3, 'a refused key is not tried on the next number')
	assert.equal(host.status.at(-1)[0], 'authentication_failure')
	status = 200
	await host.press('send_template', options)
	assert.equal(host.status.at(-1)[0], 'ok')
	assert.ok(!host.look('failed', { whose: 'button' }))
	await host.module.destroy()
})

test('presets name only what exists', async () => {
	const host = await start()
	const listed = host.structure.flatMap((section: any) => section.definitions.flatMap((group: any) => group.presets))
	assert.deepEqual(listed.sort(), Object.keys(host.presets).sort())
	for (const preset of Object.values<any>(host.presets)) {
		for (const feedback of preset.feedbacks) {
			const known = host.feedbacks[feedback.feedbackId].options.map((option: any) => option.id)
			assert.deepEqual(Object.keys(feedback.options).sort(), known.sort())
		}
		for (const action of preset.steps.flatMap((step: any) => step.down)) {
			const known = host.actions[action.actionId].options.map((option: any) => option.id)
			assert.deepEqual(Object.keys(action.options).sort(), known.sort())
		}
		for (const [, name] of preset.style.text.matchAll(/\$\([^:]+:([^)]+)\)/g)) assert.ok(host.variables[name], name)
	}
	await host.module.destroy()
})
