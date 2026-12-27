// A small agent for the tests: it speaks the protocol and does what the message names.
import { createInterface } from 'node:readline'

const out = (message) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`)
const waiting = new Map()
let next = 100
const ask = (method, params) => new Promise((resolve) => { waiting.set(next, resolve); out({ id: next++, method, params }) })
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const sessions = new Map()
let signedIn = !process.env.NEEDS_LOGIN
let count = 0
const options = [
  { id: 'model', name: 'Model', category: 'model', type: 'select', currentValue: 'big', options: [{ value: 'big', name: 'Big' }, { value: 'small', name: 'Small' }] },
  { id: 'fast', name: 'Fast', type: 'boolean', currentValue: false },
]
const commands = [{ name: 'review', description: 'Review the changes of this branch' }, { name: 'test', description: 'Run the tests', input: { hint: 'which tests' } }]

const reply = `خطأ الاتصال سببه أن \`DATABASE_URL\` غير موجود في ملف .env، فيرجع \`connect()\` القيمة null.

## ما الذي تغيّر

1. أضفت فحصًا في src/db.js قبل الاتصال.
2. حدّثت README.md بالخطوة الناقصة.
3. شغّلت npm test -- --watch=false ونجحت الاختبارات (12/12).

| الملف | قبل | بعد |
|---|---|---|
| src/db.js | يفشل بلا رسالة | يكتب Missing DATABASE_URL |
| README.md | بلا شرح | خطوة cp .env.example .env |

\`\`\`js
if (!process.env.DATABASE_URL) {
  throw new Error('Missing DATABASE_URL')
}
\`\`\`

The variable is read once, when the server starts.`

const actions = {
  async initialize({ protocolVersion, clientCapabilities }) {
    actions.client = clientCapabilities
    return {
      protocolVersion: Number(process.env.VERSION) || protocolVersion,
      agentCapabilities: { loadSession: true, promptCapabilities: { image: true }, sessionCapabilities: { list: {} } },
      agentInfo: { name: 'test-agent', title: 'Test Agent', version: '1.0.0' },
      authMethods: process.env.NEEDS_LOGIN ? [{ id: 'web', name: 'Sign in with the browser' }] : [],
    }
  },
  async authenticate({ methodId }) {
    if (methodId !== 'web') throw { code: -32602, message: 'Unknown method' }
    signedIn = true
    return {}
  },
  async 'session/new'({ cwd }) {
    if (!signedIn) throw { code: -32000, message: 'Authentication required' }
    const sessionId = `s${++count}`
    sessions.set(sessionId, { cwd, stopped: false })
    out({ method: 'session/update', params: { sessionId, update: { sessionUpdate: 'available_commands_update', availableCommands: commands } } })
    return { sessionId, configOptions: options }
  },
  async 'session/list'({ cwd }) {
    return { sessions: [{ sessionId: 'old', cwd, title: 'إصلاح صفحة الدفع', updatedAt: '2026-12-26T18:20:00Z' }] }
  },
  async 'session/load'({ sessionId, cwd }) {
    sessions.set(sessionId, { cwd, stopped: false })
    const say = (update) => out({ method: 'session/update', params: { sessionId, update } })
    say({ sessionUpdate: 'user_message_chunk', messageId: 'u1', content: { type: 'text', text: 'أصلح صفحة ' } })
    say({ sessionUpdate: 'user_message_chunk', messageId: 'u1', content: { type: 'text', text: 'الدفع' } })
    say({ sessionUpdate: 'agent_message_chunk', messageId: 'a1', content: { type: 'text', text: 'تم.' } })
    return { configOptions: options }
  },
  async 'session/set_config_option'({ configId, value }) {
    options.find(({ id }) => id === configId).currentValue = value
    return { configOptions: options }
  },
  async 'session/prompt'({ sessionId, prompt }) {
    const session = sessions.get(sessionId)
    session.stopped = false
    const say = (update) => out({ method: 'session/update', params: { sessionId, update } })
    const text = prompt.map((block) => block.text ?? `[${block.mimeType}]`).join(' ')
    if (text === 'pid') {
      say({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: String(process.pid) } })
    } else if (text.startsWith('echo ')) {
      say({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: text.slice(5) } })
    } else if (text === 'fail') {
      throw { code: -32603, message: 'Internal error', data: { details: 'The model is not available' } }
    } else if (text === 'login') {
      signedIn = false
      throw { code: -32000, message: 'Authentication required' }
    } else if (text === 'exit') {
      process.stderr.write('Segmentation fault\n')
      process.exit(3)
    } else if (text === 'wait') {
      while (!session.stopped) await pause(10)
      return { stopReason: 'cancelled' }
    } else if (text === 'ask') {
      const answer = await ask('elicitation/create', {
        sessionId, mode: 'form', message: 'أي قاعدة بيانات تريد؟',
        requestedSchema: {
          type: 'object', required: ['database'],
          properties: {
            database: { type: 'string', title: 'قاعدة البيانات', oneOf: [{ const: 'pg', title: 'PostgreSQL', description: 'موجودة على الخادم' }, { const: 'lite', title: 'SQLite' }] },
            tables: { type: 'array', title: 'الجداول', items: { enum: ['orders', 'users'] }, default: ['orders'] },
            port: { type: 'integer', title: 'المنفذ', default: 5432 },
            seed: { type: 'boolean', title: 'أضف بيانات تجريبية' },
          },
        },
      })
      say({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: JSON.stringify(answer) } })
    } else if (text === 'unknown') {
      const answer = await ask('fs/read_text_file', { sessionId, path: '/etc/passwd' })
      say({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: JSON.stringify(answer) } })
    } else {
      say({ sessionUpdate: 'session_info_update', title: 'خطأ الاتصال بقاعدة البيانات' })
      say({ sessionUpdate: 'agent_thought_chunk', messageId: 't', content: { type: 'text', text: 'المستخدم يريد معرفة سبب خطأ connect() في src/db.js. أبدأ بقراءة الملف.' } })
      say({ sessionUpdate: 'plan', entries: [{ content: 'قراءة src/db.js', status: 'completed', priority: 'high' }, { content: 'إضافة فحص DATABASE_URL', status: 'in_progress', priority: 'high' }, { content: 'تشغيل npm test', status: 'pending', priority: 'medium' }] })
      say({ sessionUpdate: 'tool_call', toolCallId: 'read', title: 'Read src/db.js', kind: 'read', status: 'completed', locations: [{ path: `${session.cwd}/src/db.js`, line: 4 }] })
      say({ sessionUpdate: 'tool_call', toolCallId: 'edit', title: 'Edit `src/db.js`', kind: 'edit', status: 'completed', content: [{ type: 'diff', path: `${session.cwd}/src/db.js`, oldText: "import pg from 'pg'\n\nexport function connect() {\n  const url = process.env.DATABASE_URL\n  if (!url) return null\n  return new pg.Pool({ connectionString: url })\n}\n", newText: "import pg from 'pg'\n\nexport function connect() {\n  const url = process.env.DATABASE_URL\n  if (!url) throw new Error('Missing DATABASE_URL')\n  return new pg.Pool({ connectionString: url })\n}\n" }] })
      say({ sessionUpdate: 'tool_call', toolCallId: 'docs', title: 'Edit `README.md`', kind: 'edit', status: 'completed', content: [{ type: 'diff', path: `${session.cwd}/README.md`, oldText: '# متجر العسل\n\nشغّل npm install ثم npm start.\n', newText: '# متجر العسل\n\nانسخ .env.example إلى .env أولًا.\nشغّل npm install ثم npm start.\n' }] })
      const { outcome } = await ask('session/request_permission', {
        sessionId,
        toolCall: { toolCallId: 'run', title: '`npm test -- --watch=false`', kind: 'execute', status: 'pending', rawInput: { command: 'npm test -- --watch=false' } },
        options: [{ optionId: 'once', name: 'Allow once', kind: 'allow_once' }, { optionId: 'always', name: 'Yes, and do not ask again for npm test', kind: 'allow_always' }, { optionId: 'no', name: 'Reject', kind: 'reject_once' }],
      })
      if (outcome.outcome === 'cancelled') return { stopReason: 'cancelled' }
      say({ sessionUpdate: 'tool_call_update', toolCallId: 'run', status: outcome.optionId === 'no' ? 'failed' : 'completed', content: [{ type: 'content', content: { type: 'text', text: '```\n12 passed\n```' } }] })
      for (const part of reply.match(/[\s\S]{1,17}/g)) { say({ sessionUpdate: 'agent_message_chunk', messageId: 'answer', content: { type: 'text', text: part } }); if (process.env.SLOW) await pause(8) }
      say({ sessionUpdate: 'usage_update', used: 53000, size: 200000 })
    }
    return { stopReason: 'end_turn' }
  },
}

console.log('Test Agent is starting')
createInterface({ input: process.stdin }).on('line', async (line) => {
  const { id, method, params, result, error } = JSON.parse(line)
  if (!method) return waiting.get(id)?.(result ?? { error })
  if (method === 'session/cancel') { const session = sessions.get(params.sessionId); if (session) session.stopped = true; return }
  try {
    if (!actions[method]) throw { code: -32601, message: 'Method not found' }
    out({ id, result: await actions[method](params) })
  } catch (problem) {
    out({ id, error: { code: problem.code ?? -32603, message: problem.message, data: problem.data } })
  }
}).on('close', () => { if (!process.env.STUBBORN) process.exit() })
if (process.env.STUBBORN) setInterval(() => {}, 1000)
