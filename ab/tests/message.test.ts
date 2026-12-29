import assert from 'node:assert/strict'
import { test } from 'node:test'
import { looksLikeKey, readNumbers, send, templateValue, templateValues } from '../src/message.ts'

const KEY = 'abk_test'
const text = { kind: 'text', text: 'Doors open' } as const

function server(...answers: Array<[number, unknown?] | Error>): {
	calls: Array<{ url: string; init: RequestInit; body: any }>
	fetch: (url: string, init: RequestInit) => Promise<Response>
} {
	const calls: Array<{ url: string; init: RequestInit; body: any }> = []
	return {
		calls,
		fetch: async (url, init) => {
			calls.push({ url, init, body: JSON.parse(String(init.body)) })
			const answer = answers[Math.min(calls.length, answers.length) - 1]
			if (answer instanceof Error) throw answer
			return new Response(typeof answer[1] === 'string' ? answer[1] : JSON.stringify(answer[1] ?? {}), {
				status: answer[0],
			})
		},
	}
}

test('numbers as people write them', () => {
	assert.deepEqual(readNumbers('+20 100 123 4567, 00966501234567; (44) 7700-900123'), {
		numbers: ['201001234567', '966501234567', '447700900123'],
		wrong: [],
	})
	assert.deepEqual(readNumbers('٢٠١٠٠١٢٣٤٥٦٧، ۹۸۹۱۲۱۲۳۴۵۶۷').numbers, ['201001234567', '989121234567'])
	assert.deepEqual(readNumbers('201001234567\n+201001234567').numbers, ['201001234567'])
	assert.deepEqual(readNumbers('01001234567, sara, 12').wrong, ['01001234567', 'sara', '12'])
	assert.deepEqual(readNumbers('  ,, '), { numbers: [], wrong: [] })
	assert.equal(readNumbers(Array.from({ length: 30 }, (_, n) => `2010012345${10 + n}`).join()).numbers.length, 20)
})

test('keys', () => {
	assert.ok(looksLikeKey('abk_Ab-9_z'))
	for (const wrong of ['', 'abk_', 'sk_123', 'abk_a b', 'abk_a\nX: y']) assert.ok(!looksLikeKey(wrong))
})

test('values of a template', () => {
	assert.equal(templateValue(' Camera 2\r\n\tis   down '), 'Camera 2; is down')
	assert.equal(templateValue('  '), '-')
	assert.equal(Array.from(templateValue('🎤'.repeat(700))).length, 600)
	assert.deepEqual(templateValues(['a', '', 'c', '', ' ']), ['a', '-', 'c'])
	assert.deepEqual(templateValues(['', '']), [])
})

test('a text goes out once', async () => {
	const s = server([200])
	const answer = await send(KEY, '201001234567', '', text, 'r1', { fetch: s.fetch, waits: [1, 1] })
	assert.deepEqual(answer.result, 'sent')
	assert.equal(s.calls.length, 1)
	assert.equal(s.calls[0].url, 'https://app.arabybot.com/api/v1/messages/text')
	assert.deepEqual(s.calls[0].body, { to: '201001234567', reference: 'r1', text: 'Doors open' })
	assert.equal((s.calls[0].init.headers as Record<string, string>).Authorization, 'Bearer abk_test')
})

test('a template carries its values and the sender', async () => {
	const s = server([202])
	const letter = { kind: 'template', template: 'crew_call', language: 'ar', variables: ['Sara', 'Stage 2'] } as const
	const answer = await send(KEY, '1', '966501234567', { ...letter, variables: [...letter.variables] }, 'r2', {
		fetch: s.fetch,
		waits: [1],
	})
	assert.equal(answer.result, 'unsure')
	assert.equal(s.calls.length, 1, 'what may have arrived never goes again')
	assert.deepEqual(s.calls[0].body, {
		to: '1',
		reference: 'r2',
		template: 'crew_call',
		language: 'ar',
		variables: ['Sara', 'Stage 2'],
		from: '966501234567',
	})
})

test('it tries again with the same reference', async () => {
	const s = server(new Error('offline'), [503, 'busy'], [200])
	const answer = await send(KEY, '1', '', text, 'same', { fetch: s.fetch, waits: [1, 1] })
	assert.equal(answer.result, 'sent')
	assert.deepEqual(
		s.calls.map((call) => call.body.reference),
		['same', 'same', 'same'],
	)
	const down = server(new Error('offline'))
	assert.deepEqual(
		await send(KEY, '1', '', text, 'r', { fetch: down.fetch, waits: [1, 1] }).then((a) => a.reason),
		'ArabyBot could not be reached',
	)
	assert.equal(down.calls.length, 3)
})

test('a refusal is final and says why', async () => {
	const s = server([422, { error_code: 'outside_window', message_en: 'More than 24 hours' }])
	const answer = await send(KEY, '1', '', text, 'r', { fetch: s.fetch, waits: [1, 1] })
	assert.deepEqual(
		{ result: answer.result, reason: answer.reason, refused: answer.refused },
		{ result: 'failed', reason: 'outside_window: More than 24 hours', refused: false },
	)
	assert.equal(s.calls.length, 1)
	const key = server([401, '<html>'])
	const no = await send(KEY, '1', '', text, 'r', { fetch: key.fetch, waits: [1] })
	assert.ok(no.refused)
	assert.equal(no.reason, 'ArabyBot answered 401')
})

test('closing the connection ends the waiting', async () => {
	const stop = new AbortController()
	const s = server([503])
	const started = Date.now()
	setTimeout(() => stop.abort(), 20)
	await send(KEY, '1', '', text, 'r', { fetch: s.fetch, waits: [5000], signal: stop.signal })
	assert.ok(Date.now() - started < 1000)
	assert.equal(s.calls.length, 1)
})
