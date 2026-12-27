// Starts real agents of the registry and tells how far each gets on a computer without any account:
//   node fixtures/real.js claude-acp codex-acp
// An agent that needs an account ends at "login" or tells its problem. One that is ready gets a message.
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fromRegistry, registry } from '../src/agents.js'
import { Chat } from '../src/chat.js'

const agents = fromRegistry(await (await fetch(registry)).json())
const folder = mkdtempSync(join(tmpdir(), 'rtl-agent-chat-'))
writeFileSync(join(folder, 'README.md'), '# متجر العسل\n')

for (const id of process.argv.slice(2)) {
  let look = () => {}
  const entries = []
  const chat = new Chat({
    folder, agents, version: '0.0.0',
    publish: (event) => {
      if (event.type === 'add') entries.push(event.entry)
      if (event.type === 'change') entries[event.at] = event.entry
      if (event.type === 'more') entries.at(-1).blocks.at(-1).text += event.text
      look()
    },
  })
  const until = (test, ms) => new Promise((resolve) => {
    const timer = setTimeout(resolve, ms)
    look = () => { if (test()) { clearTimeout(timer); resolve() } }
    look()
  })
  const began = Date.now()
  chat.start({ id })
  await until(() => ['ready', 'login'].includes(chat.state.status) || chat.state.problem, 150000)
  const { status, agent, login, problem, session, can } = chat.state
  console.log(`== ${id}: ${status} after ${Math.round((Date.now() - began) / 1000)} s`)
  console.log(JSON.stringify({ agent, can, login, problem, options: session?.options?.map((o) => `${o.id}:${o.type}`), modes: session?.modes?.availableModes?.map((m) => m.id) }, null, 1))
  if (status === 'ready') {
    chat.prompt({ text: 'السلام عليكم' })
    await until(() => !chat.state.busy, 60000)
    console.log(`after a message: ${chat.state.status}`, JSON.stringify(chat.state.problem), JSON.stringify(entries).slice(0, 1500))
  }
  chat.leave()
  await new Promise((resolve) => setTimeout(resolve, 1000))
}
process.exit()
