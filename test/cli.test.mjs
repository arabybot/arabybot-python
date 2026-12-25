// The whole way, through Sanity's own command: "sanity functions test" applies the filter and the projection
// of sanity.blueprint.ts and runs the function as Sanity does.
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {after, before, beforeEach, test} from 'node:test'
import {promisify} from 'node:util'
import {fakeApi} from './api.mjs'

const run = promisify(execFile)
let api

const sanity = (name, args) =>
  run('npx', ['sanity', 'functions', 'test', name, ...args], {
    env: {...process.env, ARABYBOT_API: api.url, ARABYBOT_SEND_KEY: 'abk_test'},
    timeout: 120_000,
  })
const post = {_id: 'post-1', _rev: 'a1', _type: 'post', title: 'A new clinic opens', slug: {current: 'clinic'}}
const booking = {_id: 'b-7', _rev: 'a1', _type: 'booking', status: 'asked', phone: '+20 100 123 4567', language: 'ar', guest: 'سارة', date: '2027-01-05', time: '19:30'}

before(async () => {
  api = await fakeApi()
})
after(() => api.close())
beforeEach(() => {
  api.asked.length = 0
})

test('a published story reaches the two phones of the team', async () => {
  const {stdout, stderr} = await sanity('story-is-live', ['--event', 'create', '--data', JSON.stringify(post)])
  assert.equal(api.asked.length, 2, stdout + stderr)
  assert.deepEqual(api.asked[0].variables, ['A new clinic opens', 'https://www.example.com/blog/clinic'])
})

test('a confirmed booking reaches the guest, in the language of the booking', async () => {
  const now = {...booking, _rev: 'a2', status: 'confirmed'}
  const {stdout, stderr} = await sanity('booking-confirmed', ['--event', 'update', '--data-before', JSON.stringify(booking), '--data-after', JSON.stringify(now)])
  assert.equal(api.asked.length, 1, stdout + stderr)
  assert.equal(api.asked[0].to, '201001234567')
  assert.equal(api.asked[0].template, 'booking_confirmed')
  assert.equal(api.asked[0].language, 'ar')
  assert.deepEqual(api.asked[0].variables, ['سارة', '2027-01-05', '19:30'])
})

test('another change to a confirmed booking says nothing', async () => {
  const was = {...booking, status: 'confirmed'}
  await sanity('booking-confirmed', ['--event', 'update', '--data-before', JSON.stringify(was), '--data-after', JSON.stringify({...was, _rev: 'a3', time: '20:00'})]).catch(() => {})
  assert.equal(api.asked.length, 0)
})
