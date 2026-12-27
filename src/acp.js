// The Agent Client Protocol, version 1, over the standard input and output of a program: one JSON message per line.
import { spawn } from 'node:child_process'
import { StringDecoder } from 'node:string_decoder'

export const protocolVersion = 1

export class RpcError extends Error {
  constructor({ code = -32603, message = 'Internal error', data } = {}) {
    super(message)
    this.code = code
    this.data = data
  }
}

// npx and most agents are .cmd files on Windows, and those only start through cmd.exe.
function start(command, args, options) {
  if (process.platform !== 'win32') return spawn(command, args, options)
  const quote = (word) => {
    if (/["%\r\n]/.test(word)) throw new Error(`This cannot be passed on Windows: ${word}`)
    return /^[\w@./\\:=-]+$/.test(word) ? word : `"${word}"`
  }
  const line = [command, ...args].map(quote).join(' ')
  return spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${line}"`], { ...options, windowsVerbatimArguments: true, windowsHide: true })
}

export class Agent {
  #child
  #waiting = new Map()
  #next = 0
  #stderr = ''

  /** handlers: { request(method, params), notification(method, params), exit({ code, signal, error, stderr }) } */
  constructor({ command, args = [], env = {}, cwd }, handlers) {
    this.handlers = handlers
    this.#child = start(command, args, { cwd, env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'pipe'] })
    const child = this.#child
    // readline would also cut at U+2028, which JSON allows inside a text
    const decoder = new StringDecoder('utf8')
    let rest = ''
    child.stdout.on('data', (data) => {
      const lines = (rest + decoder.write(data)).split('\n')
      rest = lines.pop()
      for (const line of lines) if (line.trim()) this.#receive(line)
    })
    child.stderr.on('data', (data) => { this.#stderr = (this.#stderr + data).slice(-4000) })
    child.stdin.on('error', () => {})
    let over = false
    const end = (how) => {
      if (over) return
      over = true
      const error = new RpcError({ code: 'stopped', message: 'The agent has stopped.' })
      for (const { reject } of this.#waiting.values()) reject(error)
      this.#waiting.clear()
      this.handlers.exit({ ...how, stderr: this.#stderr.trim() })
    }
    child.on('error', (error) => end({ error }))
    child.on('close', (code, signal) => end({ code, signal }))
  }

  request(method, params) {
    const id = this.#next++
    return new Promise((resolve, reject) => {
      this.#waiting.set(id, { resolve, reject })
      this.#send({ id, method, params })
    })
  }

  notify(method, params) {
    this.#send({ method, params })
  }

  stop() {
    this.#child.stdin.end()
    this.#child.kill()
  }

  #send(message) {
    // agents that read with node:readline would cut the message at these two letters
    const line = JSON.stringify({ jsonrpc: '2.0', ...message }).replace(/[\u2028\u2029]/g, (sign) => `\\u${sign.charCodeAt(0).toString(16)}`)
    if (this.#child.stdin.writable) this.#child.stdin.write(`${line}\n`)
  }

  async #receive(line) {
    let message
    // some agents print a greeting before they speak the protocol
    try { message = JSON.parse(line) } catch { return }
    if (!message || typeof message !== 'object') return
    if (message.method === undefined) {
      const waiting = this.#waiting.get(message.id)
      if (!waiting) return
      this.#waiting.delete(message.id)
      if (message.error) waiting.reject(new RpcError(message.error))
      else waiting.resolve(message.result ?? {})
      return
    }
    if (message.id === undefined) return this.handlers.notification(message.method, message.params ?? {})
    try {
      this.#send({ id: message.id, result: await this.handlers.request(message.method, message.params ?? {}) })
    } catch (error) {
      this.#send({ id: message.id, error: { code: error.code ?? -32603, message: error.message } })
    }
  }
}
