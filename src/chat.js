// One conversation with one agent: what the agent says is kept as a list of entries, and every change goes to the browser.
import { Agent, protocolVersion } from './acp.js'

const authRequired = -32000

export class Chat {
  #agent = null
  #session = null
  #entries = []
  #asks = new Map()
  #ask = 0
  #loading = false
  #turn = 0
  #unsent = null

  constructor({ folder, version, agents, publish }) {
    this.version = version
    this.publish = publish
    this.state = { folder, agents, status: 'choose', agent: null, can: {}, login: [], session: null, busy: false, problem: null }
  }

  snapshot() {
    return { type: 'all', state: this.state, entries: this.#entries }
  }

  #set(change) {
    Object.assign(this.state, change)
    this.publish({ type: 'state', state: change })
  }

  #setSession(change) {
    this.#set({ session: { ...this.state.session, ...change } })
  }

  #add(entry) {
    this.#entries.push(entry)
    this.publish({ type: 'add', entry })
    return entry
  }

  #changed(entry) {
    this.publish({ type: 'change', at: this.#entries.indexOf(entry), entry })
  }

  #last(test) {
    for (let i = this.#entries.length - 1; i >= 0; i--) if (test(this.#entries[i])) return this.#entries[i]
  }

  // --- what the person can do

  async start({ id }) {
    const chosen = this.state.agents.find((agent) => agent.id === id)
    if (!chosen) throw new Error('unknown agent')
    this.leave()
    this.#set({ status: 'starting', agent: { name: chosen.name, command: [chosen.command, ...chosen.args].join(' ') }, problem: null })
    let agent = null
    const handlers = {
      request: (method, params) => this.#request(method, params),
      notification: (method, params) => { if (method === 'session/update' && this.#agent === agent) this.#update(params) },
      exit: (how) => { if (this.#agent === agent) this.#stopped(how) },
    }
    try {
      agent = this.#agent = new Agent({ command: chosen.command, args: chosen.args, env: chosen.env, cwd: this.state.folder }, handlers)
      const about = await agent.request('initialize', {
        protocolVersion,
        clientCapabilities: {
          fs: { readTextFile: false, writeTextFile: false },
          terminal: false,
          session: { notices: {}, configOptions: { boolean: {} } },
          elicitation: { form: {}, url: {} },
        },
        clientInfo: { name: 'rtl-agent-chat', title: 'RTL Agent Chat', version: this.version },
      })
      if (about.protocolVersion !== protocolVersion) throw new Error(`The agent speaks version ${about.protocolVersion} of the protocol, this program speaks version ${protocolVersion}.`)
      const can = about.agentCapabilities ?? {}
      this.#set({
        agent: { ...this.state.agent, name: about.agentInfo?.title || about.agentInfo?.name || chosen.name, version: about.agentInfo?.version },
        can: { images: !!can.promptCapabilities?.image, load: !!can.loadSession, list: !!can.sessionCapabilities?.list },
        login: (about.authMethods ?? []).filter((method) => (method.type ?? 'agent') === 'agent').map(({ id, name, description }) => ({ id, name, description })),
      })
      await this.open()
    } catch (error) {
      if (this.#agent !== agent || error.code === 'stopped') return
      this.leave()
      this.#set({ status: 'choose', problem: { kind: 'start', name: chosen.name, message: describe(error) } })
    }
  }

  async open() {
    this.#clear()
    this.#set({ status: 'starting' })
    try {
      this.#begin(await this.#agent.request('session/new', { cwd: this.state.folder, mcpServers: [] }))
    } catch (error) {
      if (error.code !== authRequired) throw error
      this.#set({ status: 'login', problem: null })
    }
  }

  async login({ method }) {
    try {
      await this.#agent.request('authenticate', { methodId: method })
      await this.open()
      const unsent = this.#unsent
      if (unsent && this.state.status === 'ready') this.prompt(unsent)
    } catch (error) {
      if (error.code !== 'stopped') this.#set({ status: 'login', problem: { kind: 'login', message: describe(error) } })
    }
  }

  async prompt({ text = '', images = [] }) {
    if (this.state.status !== 'ready' || this.state.busy || !(text.trim() || images.length)) return
    const agent = this.#agent
    const session = this.#session
    const pictures = this.state.can.images ? images.map(({ mimeType, data }) => ({ type: 'image', mimeType, data })) : []
    const blocks = [...(text.trim() ? [{ type: 'text', text }] : []), ...pictures]
    this.#turn++
    this.#unsent = null
    this.#add({ kind: 'user', blocks })
    this.#set({ busy: true })
    try {
      const { stopReason } = await agent.request('session/prompt', { sessionId: session, prompt: blocks })
      if (this.#session === session && stopReason !== 'end_turn') this.#add({ kind: 'end', reason: stopReason })
    } catch (error) {
      if (this.#session !== session || error.code === 'stopped') return
      if (error.code === authRequired) {
        this.#unsent = { text, images } // it goes out after the sign-in
        this.#set({ status: 'login', problem: null })
      } else this.#add({ kind: 'problem', message: describe(error) })
    } finally {
      if (this.#session === session) this.#set({ busy: false })
    }
  }

  cancel() {
    if (!this.state.busy) return
    this.#agent.notify('session/cancel', { sessionId: this.#session })
    for (const ask of this.#asks.values()) ask.cancel()
  }

  answer({ ask, option, action, content }) {
    this.#asks.get(ask)?.answer({ option, action, content })
  }

  async option({ id, value }) {
    const { session } = this.state
    if (id === 'mode' && session.modes) {
      await this.#agent.request('session/set_mode', { sessionId: this.#session, modeId: value })
      this.#setSession({ modes: { ...session.modes, currentModeId: value } })
    } else {
      const typed = typeof value === 'boolean' ? { type: 'boolean' } : {}
      const { configOptions } = await this.#agent.request('session/set_config_option', { sessionId: this.#session, configId: id, ...typed, value })
      if (configOptions) this.#setSession({ options: configOptions })
    }
  }

  async history() {
    if (!this.state.can.list) return { sessions: [] }
    const sessions = []
    let cursor
    do {
      const page = await this.#agent.request('session/list', { cwd: this.state.folder, ...(cursor ? { cursor } : {}) })
      sessions.push(...(page.sessions ?? []))
      cursor = page.nextCursor
    } while (cursor && sessions.length < 200)
    return { sessions: sessions.map(({ sessionId, title, updatedAt }) => ({ id: sessionId, title, updatedAt })) }
  }

  async load({ id, title }) {
    if (!this.state.can.load) return
    this.cancel()
    this.#clear()
    this.#session = id
    this.#loading = true
    this.#set({ status: 'loading', session: { title } })
    try {
      this.#begin({ sessionId: id, ...(await this.#agent.request('session/load', { sessionId: id, cwd: this.state.folder, mcpServers: [] })) }, title)
    } finally {
      this.#loading = false
    }
  }

  leave() {
    const agent = this.#agent
    this.#agent = null
    this.#unsent = null
    this.#clear()
    agent?.stop()
    this.#set({ status: 'choose', agent: null, can: {}, login: [], problem: null })
  }

  // --- what the agent does

  #clear() {
    for (const ask of this.#asks.values()) ask.cancel()
    this.#session = null
    this.#entries = []
    this.publish({ type: 'clear' })
    this.#set({ session: null, busy: false })
  }

  #begin({ sessionId, configOptions, modes }, title) {
    this.#session = sessionId
    this.#set({ status: 'ready', problem: null, session: { commands: [], ...this.state.session, title, options: configOptions ?? null, modes: configOptions?.length ? null : modes ?? null } })
  }

  #stopped({ error, stderr }) {
    const { name } = this.state.agent
    // one folder of the PATH that this user may not open turns "not found" into "access denied"
    const missing = error?.code === 'ENOENT' || (error?.code === 'EACCES' && !error.path?.includes('/'))
    this.#agent = null
    this.#clear()
    this.#set({ status: 'choose', agent: null, can: {}, login: [], problem: { kind: missing ? 'missing' : 'stopped', name, message: missing ? error.path : stderr || error?.message || '' } })
  }

  #update({ sessionId, update }) {
    // the commands of a new session can arrive before the answer that names it
    if (this.#session && sessionId !== this.#session) return
    switch (update.sessionUpdate) {
      case 'user_message_chunk': return this.#loading && this.#say('user', update)
      case 'agent_message_chunk': return this.#say('agent', update)
      case 'agent_thought_chunk': return this.#say('thought', update)
      case 'tool_call':
      case 'tool_call_update': return this.#tool(update)
      case 'plan': return this.#plan(update.entries ?? [])
      case 'available_commands_update': return this.#setSession({ commands: update.availableCommands ?? [] })
      case 'current_mode_update': return this.state.session?.modes && this.#setSession({ modes: { ...this.state.session.modes, currentModeId: update.currentModeId } })
      case 'config_option_update': return this.#setSession({ options: update.configOptions ?? null })
      case 'session_info_update': return update.title !== undefined && this.#setSession({ title: update.title })
      case 'usage_update': return this.#setSession({ usage: { used: update.used, size: update.size, cost: update.cost } })
      case 'notice': return this.#add({ kind: 'notice', severity: update.severity, title: update.title, description: update.description })
    }
  }

  #say(kind, { messageId, content }) {
    const last = this.#entries[this.#entries.length - 1]
    if (last?.kind !== kind || (messageId && last.id && last.id !== messageId)) return this.#add({ kind, id: messageId, blocks: [content] })
    const block = last.blocks[last.blocks.length - 1]
    if (content.type === 'text' && block?.type === 'text') {
      block.text += content.text
      this.publish({ type: 'more', text: content.text })
    } else {
      last.blocks.push(content)
      this.#changed(last)
    }
  }

  #tool(update) {
    const known = this.#last((entry) => entry.kind === 'tool' && entry.id === update.toolCallId)
    const entry = known ?? { kind: 'tool', id: update.toolCallId, title: '', tool: 'other', status: 'pending', content: [], locations: [] }
    for (const [from, to] of [['title', 'title'], ['kind', 'tool'], ['status', 'status'], ['content', 'content'], ['locations', 'locations'], ['rawInput', 'input']]) {
      if (update[from] !== undefined && update[from] !== null) entry[to] = update[from]
    }
    if (known) this.#changed(entry)
    else this.#add(entry)
    return entry
  }

  #plan(steps) {
    const known = this.#last((entry) => entry.kind === 'plan' && entry.turn === this.#turn)
    if (!known) return this.#add({ kind: 'plan', turn: this.#turn, steps })
    known.steps = steps
    this.#changed(known)
  }

  #request(method, params) {
    if (method === 'session/request_permission') {
      const tool = this.#tool(params.toolCall)
      return this.#wait({ kind: 'permission', tool: tool.id, wants: tool.tool, options: params.options }, {
        given: ({ option }) => params.options.some((o) => o.optionId === option) && [{ outcome: { outcome: 'selected', optionId: option } }, option],
        cancelled: { outcome: { outcome: 'cancelled' } },
      })
    }
    if (method === 'elicitation/create' && (params.mode === 'form' || params.mode === 'url')) {
      const { mode, message, requestedSchema, url } = params
      return this.#wait({ kind: 'question', mode, message, schema: requestedSchema, url }, {
        given: ({ action, content }) => ['accept', 'decline'].includes(action) && [{ action, ...(action === 'accept' && mode === 'form' ? { content } : {}) }, action],
        cancelled: { action: 'cancel' },
      })
    }
    throw Object.assign(new Error(`Method not found: ${method}`), { code: -32601 })
  }

  #wait(entry, { given, cancelled }) {
    const ask = ++this.#ask
    this.#add(Object.assign(entry, { ask, answer: null }))
    return new Promise((resolve) => {
      const close = (result, answer) => {
        this.#asks.delete(ask)
        entry.answer = answer
        this.#changed(entry)
        resolve(result)
      }
      this.#asks.set(ask, {
        answer: (choice) => { const good = given(choice); if (good) close(...good) },
        cancel: () => close(cancelled, 'cancelled'),
      })
    })
  }
}

function describe(error) {
  const more = typeof error.data === 'string' ? error.data : error.data?.details ?? error.data?.message
  return more && !error.message.includes(more) ? `${error.message}: ${more}` : error.message
}
