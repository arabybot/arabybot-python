import { directionOf } from './direction.js'
import { el, icon, line, markdown, show } from './view.js'
import { languages, words } from './words.js'

const stored = localStorage.getItem('language')
const asked = navigator.languages.map((tag) => tag.slice(0, 2)).find((tag) => languages[tag])
let language = languages[stored] ? stored : asked ?? 'en'
let t
let state = {}
let entries = []
let nodes = []
let draft = { text: '', images: [] }
let lost = false

async function act(action, given = {}) {
  const answer = await fetch(`/${action}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(given) })
  const result = await answer.json().catch(() => ({}))
  if (result.error) throw new Error(result.error)
  return result
}

// --- the frame

const button = (name, sign, onclick, more = {}) => el('button', { type: 'button', class: 'icon', title: name, 'aria-label': name, onclick, ...more }, icon(sign))

function draw() {
  t = Object.assign(words[language], { direction: language === 'ar' ? 'rtl' : 'ltr', root: state.folder })
  document.documentElement.lang = language
  document.documentElement.dir = t.direction
  const screen = lost ? lostScreen() : { choose: chooseScreen, starting: waitScreen, loading: waitScreen, login: loginScreen, ready: chatScreen }[state.status]?.()
  document.body.replaceChildren(head(), ...(screen ?? []))
  document.title = state.session?.title || state.agent?.name || 'RTL Agent Chat'
}

function head() {
  const ready = state.status === 'ready' && !lost
  const folder = (state.folder ?? '').split(/[\\/]/).filter(Boolean).pop() ?? state.folder
  return el('header', {},
    el('img', { src: '/icon.svg', alt: '', width: '28', height: '28' }),
    el('div', { class: 'where' }, el('strong', {}, el('bdi', { title: state.folder }, folder)), state.agent && el('span', {}, el('bdi', { title: state.agent.command }, state.agent.name))),
    ready && [
      state.can.list && state.can.load && button(t.history, 'clock', openHistory),
      button(t.newChat, 'plus', () => act('open')),
      button(t.change, 'swap', () => act('leave')),
    ],
    el('select', { 'aria-label': t.language, onchange: (event) => { language = event.target.value; localStorage.setItem('language', language); draw() } },
      Object.entries(languages).map(([code, name]) => el('option', { value: code, selected: code === language, lang: code }, name))))
}

const problem = () => state.problem && el('div', { class: 'notice error', role: 'alert' }, el('strong', {}, line(t.problem[state.problem.kind](state.problem.name), t.direction)), state.problem.message && el('pre', { dir: 'ltr' }, state.problem.message))

const lostScreen = () => [el('main', { class: 'narrow' }, el('div', { class: 'notice error', role: 'alert' }, t.problem.lost()))]

function chooseScreen() {
  const list = el('ul', { class: 'agents' })
  const fill = (search = '') => {
    const found = state.agents.filter(({ name, id }) => `${name} ${id}`.toLowerCase().includes(search.trim().toLowerCase()))
    list.replaceChildren(...(found.length ? found.map((agent) => el('li', {},
      el('div', {}, el('strong', {}, el('bdi', {}, agent.name)), agent.description && el('p', { lang: 'en' }, line(agent.description)), el('code', { dir: 'ltr' }, [agent.command, ...agent.args].join(' '))),
      el('button', { type: 'button', onclick: () => act('start', { id: agent.id }) }, t.start, el('span', { class: 'hidden' }, ` ${agent.name}`)))) : [el('li', {}, t.nothing)]))
  }
  fill()
  return [el('main', { class: 'narrow' }, problem(), el('h1', {}, t.choose), el('p', { class: 'quiet' }, t.chooseMore), el('p', { class: 'quiet' }, t.folder, el('code', { dir: 'ltr' }, state.folder)),
    state.agents.length > 6 && el('input', { type: 'search', placeholder: t.search, 'aria-label': t.search, oninput: (event) => fill(event.target.value) }), list)]
}

const about = (text) => { const host = el('div', { class: 'quiet' }); markdown(host, text, t); return host }

const waitScreen = () => [el('main', { class: 'narrow wait', 'aria-live': 'polite' }, el('p', {}, line(state.status === 'loading' ? t.loading : t.starting(state.agent?.name ?? ''), t.direction)), state.status === 'starting' && state.agent && el('code', { dir: 'ltr' }, state.agent.command), el('button', { type: 'button', onclick: () => act('leave') }, t.stop))]

const loginScreen = () => [el('main', { class: 'narrow' }, problem(), el('h1', {}, line(t.login(state.agent.name), t.direction)), el('p', { class: 'quiet' }, state.login.length ? t.loginMore : t.loginSelf),
  el('ul', { class: 'agents' }, state.login.map((method) => el('li', {}, el('div', {}, el('strong', {}, line(method.name)), method.description && about(method.description)), el('button', { type: 'button', onclick: () => act('login', { method: method.id }) }, t.start)))),
  el('div', { class: 'buttons' }, el('button', { type: 'button', onclick: () => act('open').catch(() => {}) }, t.again), el('button', { type: 'button', onclick: () => act('leave') }, t.back)))]

// --- the conversation

let talk
let composer

function chatScreen() {
  nodes = entries.map((entry) => show(entry, t, act))
  talk = el('main', { class: 'talk' }, el('div', { class: 'entries', 'aria-live': 'polite' }, nodes))
  composer = makeComposer()
  queueMicrotask(() => {
    // the buttons of a permission look for the card of their tool, which has to be on the page first
    entries.forEach((entry, i) => { if (entry.kind === 'permission') show(entry, t, act, nodes[i]) })
    talk.scrollTop = talk.scrollHeight
    composer.focus()
    empty()
  })
  return [talk, composer.node]
}

function empty() {
  talk.classList.toggle('empty', !entries.length)
  talk.dataset.hello = t.hello
}

const atEnd = () => talk.scrollHeight - talk.scrollTop - talk.clientHeight < 80

function redraw(at) {
  const stay = atEnd()
  const old = nodes[at]
  const made = show(entries[at], t, act, old)
  if (!old) talk.firstChild.append(made)
  else if (made !== old) {
    const inside = old.contains(document.activeElement)
    old.replaceWith(made)
    if (inside) composer.focus()
  }
  nodes[at] = made
  if (stay) talk.scrollTop = talk.scrollHeight
}

// Text arrives in many small pieces: the entry that grows is drawn once per frame.
let growing = null
let frame = 0
function drawGrowing() {
  cancelAnimationFrame(frame)
  const at = growing
  growing = null
  if (at !== null && nodes[at]) redraw(at)
}
function redrawSoon() {
  if (growing !== null) return
  growing = entries.length - 1
  frame = requestAnimationFrame(drawGrowing)
}

function makeComposer() {
  const input = el('textarea', { rows: '1', placeholder: t.placeholder, 'aria-label': t.placeholder, dir: t.direction })
  const go = el('button', { type: 'button', class: 'send' })
  const pictures = el('div', { class: 'pictures' })
  const menu = el('ul', { class: 'commands', role: 'listbox', hidden: true })
  const options = el('div', { class: 'options' })
  let marked = 0

  const fit = () => {
    input.dir = directionOf(input.value) ?? t.direction
    input.style.height = 'auto'
    input.style.height = `${Math.min(input.scrollHeight, 220)}px`
    draft.text = input.value
  }
  const found = () => {
    const typed = /^\/(\S*)$/.exec(input.value)
    return typed ? (state.session?.commands ?? []).filter(({ name }) => name.toLowerCase().includes(typed[1].toLowerCase())).slice(0, 8) : []
  }
  const suggest = () => {
    const list = found()
    marked = Math.min(marked, Math.max(0, list.length - 1))
    menu.hidden = !list.length
    menu.replaceChildren(...list.map((command, i) => el('li', { role: 'option', 'aria-selected': String(i === marked), onmousedown: (event) => { event.preventDefault(); take(command) } }, el('code', { dir: 'ltr' }, `/${command.name}`), line(command.description ?? ''))))
  }
  const take = (command) => {
    input.value = `/${command.name} `
    marked = 0
    fit(); suggest(); input.focus()
  }
  const addPictures = async (files) => {
    for (const file of files) {
      if (!/^image\/(?:png|jpeg|gif|webp)$/.test(file.type) || file.size > 5e6) continue
      const url = await new Promise((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(file) })
      draft.images.push({ mimeType: file.type, data: url.slice(url.indexOf(',') + 1) })
    }
    showPictures()
  }
  const showPictures = () => pictures.replaceChildren(...draft.images.map((image) => el('span', {}, el('img', { src: `data:${image.mimeType};base64,${image.data}`, alt: '' }), button(t.remove, 'close', () => { draft.images = draft.images.filter((one) => one !== image); showPictures() }))))
  const send = () => {
    if (state.busy) return act('cancel')
    if (!input.value.trim() && !draft.images.length) return
    act('prompt', { text: input.value, images: draft.images })
    draft = { text: '', images: [] }
    input.value = ''
    fit(); suggest(); showPictures()
    talk.scrollTop = talk.scrollHeight
  }
  input.addEventListener('input', () => { fit(); suggest() })
  input.addEventListener('paste', (event) => { if (state.can.images && event.clipboardData.files.length) { event.preventDefault(); addPictures(event.clipboardData.files) } })
  input.addEventListener('keydown', (event) => {
    if (event.isComposing) return
    const list = menu.hidden ? [] : found()
    if (list.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) { event.preventDefault(); marked = (marked + (event.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length; suggest() }
    else if (list.length && (event.key === 'Tab' || (event.key === 'Enter' && input.value !== `/${list[marked].name}`))) { event.preventDefault(); take(list[marked]) }
    else if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); if (!state.busy) send() }
    else if (event.key === 'Escape' && state.busy) act('cancel')
  })
  go.addEventListener('click', send)

  const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp', multiple: true, hidden: true, onchange: () => { addPictures(file.files); file.value = '' } })
  const refresh = () => {
    go.title = state.busy ? t.stop : t.send
    go.setAttribute('aria-label', go.title)
    go.classList.toggle('busy', !!state.busy)
    go.replaceChildren(icon(state.busy ? 'stop' : 'send'))
    options.replaceChildren(...optionList())
    suggest()
  }
  const node = el('footer', {}, menu, pictures, el('div', { class: 'write' }, state.can.images && [button(t.addImage, 'image', () => file.click()), file], input, go), options)
  input.value = draft.text
  queueMicrotask(fit)
  showPictures()
  refresh()
  return { node, refresh, focus: () => input.focus({ preventScroll: true }) }
}

function optionList() {
  const { options, modes, usage } = state.session ?? {}
  const out = []
  const change = (id, value) => act('option', { id, value }).catch(() => composer.refresh())
  const choice = (name, about, id, current, list) => el('label', { title: about ?? undefined }, el('span', { class: 'hidden' }, name), el('select', { onchange: (event) => change(id, event.target.value) },
    list.map((one) => (one.options ? el('optgroup', { label: one.name }, one.options.map((o) => option(o, current))) : option(one, current)))))
  const option = ({ value, name, description }, current) => el('option', { value, selected: value === current, title: description ?? undefined }, name)
  if (modes) out.push(choice('Mode', null, 'mode', modes.currentModeId, modes.availableModes.map(({ id, name, description }) => ({ value: id, name, description }))))
  for (const one of options ?? []) {
    if (one.type === 'boolean') out.push(el('label', { title: one.description ?? undefined }, el('input', { type: 'checkbox', checked: one.currentValue, onchange: (event) => change(one.id, event.target.checked) }), el('bdi', {}, one.name)))
    else if (one.type === 'select') out.push(choice(one.name, one.description, one.id, one.currentValue, one.options))
  }
  if (usage?.size) { const part = Math.min(100, Math.round((usage.used / usage.size) * 100)); out.push(el('span', { class: 'usage', title: t.used(part) }, el('progress', { max: '100', value: part }), el('span', { class: 'hidden' }, t.used(part)))) }
  return out
}

async function openHistory() {
  const { sessions } = await act('history')
  const day = new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG-u-nu-latn' : language, { dateStyle: 'medium', timeStyle: 'short' })
  const dialog = el('dialog', { 'aria-label': t.history, onclose: () => dialog.remove() }, el('div', { class: 'dialog-head' }, el('h2', {}, t.history), button(t.close, 'close', () => dialog.close())),
    sessions.length ? el('ul', {}, sessions.map((one) => el('li', {}, el('button', { type: 'button', onclick: () => { dialog.close(); act('load', one) } }, line(one.title || t.untitled, t.direction), one.updatedAt && el('small', {}, day.format(new Date(one.updatedAt))))))) : el('p', {}, t.noHistory))
  document.body.append(dialog)
  dialog.showModal()
}

// --- what comes from the program

const calm = ['busy', 'session']

const events = {
  all(event) { ({ state, entries } = event); lost = false; draw() },
  state({ state: change }) {
    Object.assign(state, change)
    if (state.status === 'ready' && Object.keys(change).every((key) => calm.includes(key)) && composer?.node.isConnected && state.session) {
      composer.refresh()
      document.title = state.session.title || state.agent.name
    } else if (Object.keys(change).some((key) => !calm.includes(key))) draw()
  },
  clear() { entries = []; nodes = []; growing = null; draft = { text: '', images: [] } },
  add({ entry }) {
    if (growing !== null) drawGrowing()
    entries.push(entry)
    if (state.status !== 'ready' || !talk?.isConnected) return
    empty()
    redraw(entries.length - 1)
  },
  change({ at, entry }) {
    entries[at] = entry
    if (state.status === 'ready' && talk?.isConnected) redraw(at)
  },
  more({ text }) {
    const { blocks } = entries[entries.length - 1]
    blocks[blocks.length - 1].text += text
    if (state.status === 'ready' && talk?.isConnected) redrawSoon()
  },
}

const source = new EventSource('/events')
source.onmessage = ({ data }) => { const event = JSON.parse(data); events[event.type](event) }
source.onerror = () => { if (!lost) { lost = true; draw() } }
