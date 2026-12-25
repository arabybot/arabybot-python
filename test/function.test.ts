import assert from 'node:assert/strict'
import {after, before, beforeEach, test} from 'node:test'
import {handler, phoneNumber} from '../functions/whatsapp-alert/index.ts'
import {fakeApi} from './api.mjs'

const doc = {id: 'post-1', rev: 'rev-a', variables: ['A new clinic opens', 'https://www.example.com/blog/clinic']}
const run = (data: object) => handler({event: {data: {...doc, ...data} as any}})
let api: Awaited<ReturnType<typeof fakeApi>>

before(async () => {
  api = await fakeApi()
})
after(() => api.close())
beforeEach(() => {
  api.asked.length = 0
  api.answers.length = 0
  Object.assign(process.env, {
    ARABYBOT_API: api.url,
    ARABYBOT_SEND_KEY: 'abk_test',
    WHATSAPP_TEMPLATE: 'story_is_live',
    WHATSAPP_TO: '+20 100 123 4567, 966501234567',
  })
  delete process.env.WHATSAPP_LANGUAGE
  delete process.env.WHATSAPP_FROM
})

test('the team gets the template, one message a phone', async () => {
  await run({})
  assert.deepEqual(api.asked.map((m) => m.to), ['201001234567', '966501234567'])
  const [first] = api.asked
  assert.equal(first.path, '/api/v1/messages/template')
  assert.equal(first.key, 'Bearer abk_test')
  assert.equal(first.template, 'story_is_live')
  assert.equal(first.language, 'en')
  assert.deepEqual(first.variables, doc.variables)
  assert.ok(first.reference.length <= 100)
  assert.notEqual(first.reference, api.asked[1].reference)
})

test('the phone on the document wins over the team', async () => {
  await run({to: '٠٠٢٠١٠٠١٢٣٤٥٦٧', language: 'ar', template: 'booking_confirmed'})
  assert.equal(api.asked.length, 1)
  assert.equal(api.asked[0].to, '201001234567')
  assert.equal(api.asked[0].language, 'ar')
  assert.equal(api.asked[0].template, 'booking_confirmed')
})

test('a document without a phone writes to nobody, not to the team', async () => {
  await run({to: null})
  await run({to: ['', null]})
  assert.equal(api.asked.length, 0)
})

test('the same phone twice is one message', async () => {
  await run({to: ['201001234567', '+20 100 123 4567', 'ask Sara']})
  assert.equal(api.asked.length, 1)
})

test('the same revision twice keeps its reference, a new revision has its own', async () => {
  await run({to: '201001234567'})
  await run({to: '201001234567'})
  await run({to: '201001234567', rev: 'rev-b'})
  const [a, b, c] = api.asked.map((m) => m.reference)
  assert.equal(a, b)
  assert.notEqual(a, c)
})

test('variables fit in a template', async () => {
  await run({to: '201001234567', variables: ['two\nlines', '', null, 7, 'ش'.repeat(900)]})
  const [lines, empty, none, number, long] = api.asked[0].variables
  assert.deepEqual([lines, empty, none, number], ['two lines', '-', '-', '7'])
  assert.equal(Array.from(long as string).length, 600)
})

test('a busy moment is asked again with the same reference', async () => {
  api.answers.push({status: 429, answer: {success: false, message_en: 'Slow down'}, headers: {'Retry-After': '1'}}, 'drop')
  await run({to: '201001234567'})
  assert.equal(api.asked.length, 3)
  assert.equal(new Set(api.asked.map((m) => m.reference)).size, 1)
})

test('a refusal is not asked again, and the error hides the phone', async () => {
  api.answers.push({status: 422, answer: {success: false, error_code: 'template_not_approved', message_en: 'The template is still in review'}})
  await assert.rejects(run({}), (error: Error) => {
    assert.match(error.message, /still in review \(template_not_approved\)/)
    assert.doesNotMatch(error.message, /201001234567|abk_test/)
    return true
  })
  assert.equal(api.asked.length, 2, 'the second phone still gets its message')
})

test('a missing key, template or revision says what to do', async () => {
  delete process.env.ARABYBOT_SEND_KEY
  await assert.rejects(run({}), /ARABYBOT_SEND_KEY is missing/)
  process.env.ARABYBOT_SEND_KEY = 'abk_test'
  delete process.env.WHATSAPP_TEMPLATE
  await assert.rejects(run({}), /No template/)
  await assert.rejects(run({rev: undefined}), /"rev": _rev/)
  assert.equal(api.asked.length, 0)
})

test('a list of customers is refused', async () => {
  await assert.rejects(run({to: Array.from({length: 51}, (_, i) => String(201000000000 + i))}), /at most/)
  assert.equal(api.asked.length, 0)
})

test('phones', () => {
  assert.equal(phoneNumber('+966 50 123 4567'), '966501234567')
  assert.equal(phoneNumber(201001234567), '201001234567')
  assert.equal(phoneNumber('01001234567'), null)
  assert.equal(phoneNumber('sara@example.com'), null)
})
