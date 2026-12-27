#!/usr/bin/env node
import { spawn } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadAgents } from '../src/agents.js'
import { serve } from '../src/server.js'

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const help = `rtl-agent-chat ${version}
Chat with a coding agent in Arabic, Persian, Hebrew or Urdu, in the browser of this computer.

  rtl-agent-chat [folder] [options] [-- command and its arguments]

  folder           the project the agent works in (default: this folder)
  --agent <id>     start this agent at once, such as claude-acp, codex-acp or gemini
  --port <number>  the port of the page (default: a free one)
  --no-open        only print the address of the page
  -- <command>     start your own agent, such as: rtl-agent-chat -- goose acp

https://github.com/arabybot/rtl-agent-chat`

function fail(message) {
  console.error(message)
  process.exit(2)
}

const words = process.argv.slice(2)
const cut = words.indexOf('--')
const own = cut < 0 ? [] : words.splice(cut).slice(1)
const options = { folder: '.', port: 0, open: true }
while (words.length) {
  const word = words.shift()
  if (word === '--help' || word === '-h') { console.log(help); process.exit() }
  else if (word === '--version' || word === '-v') { console.log(version); process.exit() }
  else if (word === '--no-open') options.open = false
  else if (word === '--agent') options.agent = words.shift() ?? fail('--agent needs a name')
  else if (word === '--port') options.port = Number(words.shift())
  else if (word.startsWith('-')) fail(`Unknown option ${word}\n\n${help}`)
  else options.folder = word
}
if (!Number.isInteger(options.port) || options.port < 0 || options.port > 65535) fail('--port needs a number')
if (cut >= 0 && !own.length) fail('Write the command after --')
const folder = resolve(options.folder)
if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory()) fail(`There is no folder ${folder}`)

const agents = await loadAgents()
if (own.length) {
  agents.unshift({ id: 'own', name: own.join(' '), command: own[0], args: own.slice(1), env: {} })
  options.agent = 'own'
}
if (options.agent && !agents.some((agent) => agent.id === options.agent)) fail(`No agent ${options.agent}. There are: ${agents.map((agent) => agent.id).join(', ')}`)
const { chat, address, close } = await serve({ folder, version, agents, port: options.port }).catch((error) => fail(error.message))

console.log(`${address}\n\nThe page works on this computer only. Ctrl+C ends it.`)
if (options.agent) chat.start({ id: options.agent })
if (options.open) {
  const [command, args] = process.platform === 'darwin' ? ['open', [address]]
    : process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', address]]
      : ['xdg-open', [address]]
  spawn(command, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref()
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { close(); process.exit() })
