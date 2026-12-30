import assert from 'node:assert/strict'
import { test } from 'node:test'

// @ts-ignore: built by "yarn build"
const { again, date, days, first, keep, left, start, trouble, variable, words } = await import('../dist/watch.js')
// @ts-ignore
const { ascii, clean, list } = await import('../dist/names.js')
const DAY = 86_400_000
const now = Date.UTC(2027, 0, 1, 12)

test('days are whole days', () => {
	assert.equal(days(now + 30 * DAY, now), 30)
	assert.equal(days(now + DAY - 1, now), 0)
	assert.equal(days(now - 1, now), -1)
	assert.equal(days(0, now), undefined)
	assert.equal(date(now), '2027-01-01')
	assert.equal(date(0), '')
})

test('names', () => {
	assert.equal(clean('https://Shop.Example.com:8443/cart?x=1'), 'shop.example.com')
	assert.equal(clean('not a name'), '')
	assert.equal(ascii('مثال.شبكة'), 'xn--mgbh0fb.xn--ngbc5azd')
	assert.deepEqual(list('example.com\nEXAMPLE.com, b-c.co.uk؛ localhost'), ['example.com', 'b-c.co.uk'])
	assert.equal(variable('shop.example.com'), 'shop_example_com')
	assert.match(variable('مثال.شبكة'), /^[\w-]+$/)
})

test('what ends first', () => {
	const a = { ...start('a.com'), domain: { state: 'ok', name: 'a.com', ends: now + 90 * DAY, registrar: '' } }
	const b = {
		...start('b.com'),
		domain: { state: 'ok', name: 'b.com', ends: now + 200 * DAY, registrar: '' },
		certificate: { state: 'ok', ends: now + 12 * DAY, issuer: '' },
	}
	assert.deepEqual(first([a, b, start('c.com')], now), {
		name: 'b.com',
		what: 'certificate',
		ends: now + 12 * DAY,
		days: 12,
	})
	assert.equal(first([start('c.com')], now), undefined)
	assert.equal(left('domain', a, now), 90)
	assert.equal(left('certificate', a, now), undefined)
})

test('what counts as trouble', () => {
	const known = (state: string, ends = now + DAY): any => ({
		...start('a.com'),
		domain: { state, ends, name: '', registrar: '' },
	})
	for (const state of ['expired', 'hold', 'redemption', 'deleted', 'free'])
		assert.ok(trouble('domain', known(state), now), state)
	for (const state of ['ok', 'none', 'silent']) assert.ok(!trouble('domain', known(state), now), state)
	assert.ok(!trouble('certificate', known('ok'), now), 'not looked at yet')
	assert.equal(words('domain', known('ok', now - DAY), now), 'expired', 'it ended since the module looked')
})

test('a silent registry does not wipe out the date', () => {
	const before = { state: 'ok', ends: 5 }
	const silent = { state: 'silent', ends: 0 }
	assert.equal(keep(before, silent), before)
	assert.equal(keep(undefined, silent), silent)
	assert.equal(keep(before, { state: 'free', ends: 0 }).state, 'free')
	assert.ok(again('silent', now) - now < again('ok', now) - now)
})
