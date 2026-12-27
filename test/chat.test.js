import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { request } from 'node:http'
import { serve } from '../src/server.js'

const agent = (env = {}) => ({ id: 'test', name: 'Test', command: process.execPath, args: [fileURLToPath(new URL('../fixtures/agent.js', import.meta.url))], env })

// Plays the part of the browser: signs in with the key, listens, and keeps what the page would show.
async function open(t, agents = [agent()]) {
  const program = await serve({ folder: tmpdir(), version: '0.0.0', agents })
  t.after(() => program.close())
  const { origin, searchParams } = new URL(program.address)
  const first = await fetch(program.address, { redirect: 'manual' })
  assert.equal(first.status, 303)
  const cookie = first.headers.get('set-cookie').split(';')[0]
  const page = { origin, cookie, key: searchParams.get('key'), state: {}, entries: [] }
  page.act = async (action, given = {}, headers = {}) => {
    const answer = await fetch(`${origin}/${action}`, { method: 'POST', headers: { cookie, origin, 'content-type': 'application/json', ...headers }, body: JSON.stringify(given) })
    return { status: answer.status, body: await answer.json().catch(() => null) }
  }
  const events = await fetch(`${origin}/events`, { headers: { cookie } })
  const waiting = new Set()
  page.until = (test) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`waited too long for ${test}; ${JSON.stringify(page.entries.at(-1))} ${JSON.stringify(page.state)}`)), 8000)
    const look = () => { const found = test(page); if (found) { clearTimeout(timer); waiting.delete(look); resolve(found) } }
    waiting.add(look)
    look()
  })
  ;(async () => {
    let rest = ''
    for await (const part of events.body.pipeThrough(new TextDecoderStream())) {
      rest += part
      const whole = rest.split('\n\n')
      rest = whole.pop()
      for (const text of whole.filter((one) => one.startsWith('data: '))) {
        const event = JSON.parse(text.slice(6))
        if (event.type === 'all') Object.assign(page, { state: event.state, entries: event.entries })
        else if (event.type === 'state') Object.assign(page.state, event.state)
        else if (event.type === 'clear') page.entries = []
        else if (event.type === 'add') page.entries.push(event.entry)
        else if (event.type === 'change') page.entries[event.at] = event.entry
        else if (event.type === 'more') page.entries.at(-1).blocks.at(-1).text += event.text
        for (const look of waiting) look()
      }
    }
  })().catch(() => {})
  await page.until(({ state }) => state.status)
  return page
}

const ready = async (t, agents) => {
  const page = await open(t, agents)
  await page.act('start', { id: 'test' })
  await page.until(({ state }) => state.status === 'ready')
  return page
}
const answered = ({ state, entries }) => !state.busy && entries.length > 1

test('a whole turn: thoughts, plan, tools, permission and the answer', async (t) => {
  const page = await ready(t)
  assert.equal(page.state.agent.name, 'Test Agent')
  await page.until(({ state }) => state.session.commands.length === 2)
  page.act('prompt', { text: 'صلّح الاتصال' })
  const permission = await page.until(({ entries }) => entries.find(({ kind }) => kind === 'permission'))
  assert.equal(permission.wants, 'execute')
  await page.act('answer', { ask: permission.ask, option: 'something else' })
  await page.act('answer', { ask: permission.ask, option: 'once' })
  await page.until(answered)
  assert.deepEqual(page.entries.map(({ kind }) => kind), ['user', 'thought', 'plan', 'tool', 'tool', 'tool', 'tool', 'permission', 'agent'])
  assert.equal(page.entries[6].status, 'completed')
  assert.equal(page.entries[7].answer, 'once')
  assert.match(page.entries[8].blocks[0].text, /^خطأ الاتصال[\s\S]+server starts\.$/)
  assert.equal(page.state.session.title, 'خطأ الاتصال بقاعدة البيانات')
  assert.equal(page.state.session.usage.used, 53000)
})

test('stopping the agent also closes the question it asked', async (t) => {
  const page = await ready(t)
  page.act('prompt', { text: 'go' })
  await page.until(({ entries }) => entries.find(({ kind }) => kind === 'permission'))
  await page.act('cancel')
  await page.until(answered)
  assert.deepEqual(page.entries.slice(-2).map((entry) => entry.answer ?? entry.reason), ['cancelled', 'cancelled'])
  page.act('prompt', { text: 'wait' })
  await page.until(({ state }) => state.busy)
  await page.act('cancel')
  await page.until(answered)
  assert.equal(page.entries.at(-1).reason, 'cancelled')
})

test('a form is answered with its values', async (t) => {
  const page = await ready(t)
  page.act('prompt', { text: 'ask' })
  const question = await page.until(({ entries }) => entries.find(({ kind }) => kind === 'question'))
  await page.act('answer', { ask: question.ask, action: 'accept', content: { database: 'pg' } })
  await page.until(answered)
  assert.deepEqual(JSON.parse(page.entries.at(-1).blocks[0].text), { action: 'accept', content: { database: 'pg' } })
})

// the agent of the tests reads with node:readline, which cuts at U+2028
test('letters that some readers take for the end of a line arrive whole', async (t) => {
  const page = await ready(t)
  await page.act('prompt', { text: 'echo سطر\u2028سطر\u0085 \u{1f41d}\n\nend' })
  await page.until(answered)
  assert.equal(page.entries.at(-1).blocks[0].text, 'سطر\u2028سطر\u0085 \u{1f41d}\n\nend')
})

test('settings, earlier conversations and a new one', async (t) => {
  const page = await ready(t)
  await page.act('option', { id: 'model', value: 'small' })
  await page.act('option', { id: 'fast', value: true })
  await page.until(({ state }) => state.session.options[0].currentValue === 'small' && state.session.options[1].currentValue === true)
  const { body } = await page.act('history')
  assert.deepEqual(body.sessions, [{ id: 'old', title: 'إصلاح صفحة الدفع', updatedAt: '2026-12-26T18:20:00Z' }])
  await page.act('load', body.sessions[0])
  await page.until(({ state }) => state.status === 'ready')
  assert.deepEqual(page.entries.map(({ kind, blocks }) => [kind, blocks[0].text]), [['user', 'أصلح صفحة الدفع'], ['agent', 'تم.']])
  await page.act('open')
  await page.until(({ state, entries }) => state.status === 'ready' && !entries.length)
})

test('the agent cannot use what this program did not offer', async (t) => {
  const page = await ready(t)
  await page.act('prompt', { text: 'unknown' })
  await page.until(answered)
  assert.equal(JSON.parse(page.entries.at(-1).blocks[0].text).error.code, -32601)
})

test('signing in, before the first conversation and in the middle of one', async (t) => {
  const page = await open(t, [agent({ NEEDS_LOGIN: '1' })])
  await page.act('start', { id: 'test' })
  await page.until(({ state }) => state.status === 'login')
  assert.equal(page.state.login[0].name, 'Sign in with the browser')
  await page.act('login', { method: 'no' })
  assert.equal((await page.until(({ state }) => state.problem)).state?.problem, undefined)
  await page.act('login', { method: 'web' })
  await page.until(({ state }) => state.status === 'ready')
  await page.act('prompt', { text: 'login' })
  await page.until(({ state }) => state.status === 'login')
  // the message that could not be sent goes out after the sign-in
  await page.act('login', { method: 'web' })
  await page.until(({ entries }) => entries[0]?.blocks[0].text === 'login')
})

test('leaving ends the agent, also behind another program and when it does not want to', async (t) => {
  const { args } = agent()
  const shell = process.platform === 'win32' ? { command: 'cmd', args: ['/c', process.execPath, ...args] } : { command: 'sh', args: ['-c', `"${process.execPath}" "${args[0]}"; true`] }
  const page = await ready(t, [{ ...agent({ STUBBORN: '1' }), ...shell }])
  await page.act('prompt', { text: 'pid' })
  await page.until(answered)
  const pid = Number(page.entries.at(-1).blocks[0].text)
  process.kill(pid, 0)
  await page.act('leave')
  for (let i = 0; ; i++) {
    try { process.kill(pid, 0) } catch { break }
    assert.ok(i < 60, 'still running')
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
})

test('what goes wrong is told', async (t) => {
  const page = await open(t, [agent(), { ...agent(), id: 'gone', command: 'no-such-command-here' }, { ...agent({ VERSION: '9' }), id: 'new' }])
  await page.act('start', { id: 'gone' })
  await page.until(({ state }) => state.problem?.kind === 'missing')
  await page.act('start', { id: 'new' })
  assert.match((await page.until(({ state }) => state.problem?.kind === 'start' && state)).problem.message, /version 9/)
  await page.act('start', { id: 'test' })
  await page.until(({ state }) => state.status === 'ready')
  await page.act('prompt', { text: 'fail' })
  await page.until(answered)
  assert.equal(page.entries.at(-1).message, 'Internal error: The model is not available')
  await page.act('prompt', { text: 'exit' })
  const { problem } = await page.until(({ state }) => state.status === 'choose' && state)
  assert.equal(problem.kind, 'stopped')
  assert.match(problem.message, /Segmentation fault/)
  assert.equal((await page.act('start', { id: 'rm -rf' })).status, 400)
})

test('only the page that was opened with the key gets in', async (t) => {
  const page = await open(t)
  const status = async (path, headers = {}, method = 'GET') => (await fetch(page.origin + path, { method, headers })).status
  assert.equal(await status('/'), 403)
  assert.equal(await status('/?key=wrong'), 403)
  assert.equal(await status('/events', { cookie: page.cookie.slice(0, -1) }), 403)
  assert.equal(await status('/', { cookie: page.cookie }), 200)
  assert.equal(await status('/../package.json', { cookie: page.cookie }), 404)
  assert.equal((await page.act('start', { id: 'test' }, { origin: 'https://example.com' })).status, 403)
  assert.equal((await page.act('start', { id: 'test' }, { 'content-type': 'text/plain' })).status, 403)
  assert.equal((await page.act('constructor')).status, 404)
  // a name that points at 127.0.0.1
  const { port } = new URL(page.origin)
  const answer = await new Promise((resolve, reject) => request({ host: '127.0.0.1', port, path: '/', headers: { host: `evil.example:${port}`, cookie: page.cookie } }, resolve).on('error', reject).end())
  answer.resume()
  assert.equal(answer.statusCode, 403)
})
