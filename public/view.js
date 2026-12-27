// Turns the entries of the conversation into elements. Text is always set as text, never as HTML.
import { directionOf, isolate } from './direction.js'
import { diff } from './diff.js'
import { parse, textOf } from './markdown.js'

export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag)
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === null || value === false) continue
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value)
    else if (name in node && typeof value !== 'string') node[name] = value
    else node.setAttribute(name, value === true ? '' : value)
  }
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false))
  return node
}

const icons = {
  send: 'M12 19V5M6 11l6-6 6 6',
  stop: 'M7 7h10v10H7z',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9.5h.01',
  plus: 'M12 5v14M5 12h14',
  clock: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  swap: 'M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7',
  close: 'M6 6l12 12M18 6 6 18',
  read: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  delete: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  move: 'M5 12h14M9 8l-4 4 4 4M15 8l4 4-4 4',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4 4',
  execute: 'M4 5h16v14H4zM7 9l3 3-3 3M12 15h4',
  fetch: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  other: 'M12 8v4l3 2M4 12a8 8 0 1 0 16 0 8 8 0 0 0-16 0z',
}
icons.think = icons.other
icons.switch_mode = icons.swap

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', icons[name] ?? icons.other)
  svg.append(path)
  return svg
}

// --- text

/** Plain words of a line that runs in `direction`. In a right-to-left line, words in Latin letters are kept together. */
function plain(text, direction) {
  if (direction !== 'rtl') return [text]
  return isolate(text).map(([part, ltr]) => (ltr ? el('bdi', { dir: 'ltr' }, part) : part))
}

export function line(text, fallback) {
  const direction = directionOf(text) ?? fallback ?? 'ltr'
  return el('span', { dir: direction }, plain(text, direction))
}

const own = /^(?:p|h[1-6]|blockquote|ul|ol|table)$/

function build(node, direction, t) {
  if (typeof node === 'string') return plain(node, direction)
  const [tag, attributes, ...children] = node
  if (tag === 'pre') return codeBlock(children[0][2] ?? '', attributes.language, t)
  if (tag === 'code') return el('code', { dir: 'ltr' }, children[0])
  const here = own.test(tag) ? directionOf(textOf(node)) ?? direction : direction
  const inside = children.flatMap((child) => build(child, here, t))
  if (tag === 'a') return el('a', { href: attributes.href, target: '_blank', rel: 'noopener noreferrer', ...(children[0] === attributes.href ? { dir: 'ltr' } : {}) }, children[0] === attributes.href ? attributes.href : inside)
  if (tag === 'li') return el('li', attributes.task === undefined ? {} : { class: 'task' }, attributes.task === undefined ? null : el('input', { type: 'checkbox', checked: attributes.task, disabled: true }), inside)
  if (tag === 'table') return el('div', { class: 'table', dir: here }, el('table', {}, inside))
  if (tag === 'th' || tag === 'td') return el(tag, attributes.align ? { class: attributes.align } : {}, inside)
  if (/^h[1-6]$/.test(tag)) return el(`h${Math.min(6, Number(tag[1]) + 1)}`, { dir: here }, inside)
  return el(tag, { ...(own.test(tag) ? { dir: here } : {}), title: attributes.title, start: attributes.start && String(attributes.start), class: attributes.loose && 'loose' }, inside)
}

function codeBlock(text, language, t) {
  const button = el('button', {
    type: 'button', class: 'copy',
    onclick: async () => {
      await navigator.clipboard.writeText(text)
      button.textContent = t.copied
      setTimeout(() => { button.textContent = t.copy }, 1500)
    },
  }, t.copy)
  return el('div', { class: 'code', dir: 'ltr' }, el('div', { class: 'code-head' }, el('span', {}, language ?? ''), button), el('pre', { tabindex: '0' }, el('code', {}, text)))
}

/** Markdown that grows while it is shown: only the blocks that changed are made again. */
export function markdown(host, text, t, fallback) {
  const tree = parse(text)
  const direction = directionOf(tree.map(textOf).join(' ')) ?? fallback
  host.dir = direction
  host.shown ??= []
  tree.forEach((node, i) => {
    const mark = `${direction}${JSON.stringify(node)}`
    if (host.shown[i] === mark) return
    host.shown[i] = mark
    const made = build(node, direction, t)
    if (host.children[i]) host.children[i].replaceWith(made)
    else host.append(made)
  })
  while (host.children.length > tree.length) host.lastElementChild.remove()
  host.shown.length = tree.length
}

function blocks(host, list, t, fallback) {
  list.forEach((block, i) => {
    let part = host.children[i]
    if (block.type === 'text') {
      if (!part) host.append(part = el('div', { class: 'text' }))
      markdown(part, block.text, t, fallback)
    } else if (!part) host.append(attachment(block))
  })
}

function attachment(block) {
  if (block.type === 'image' && block.data) return el('img', { class: 'picture', src: `data:${block.mimeType};base64,${block.data}`, alt: '' })
  const name = block.name ?? block.resource?.uri ?? block.uri ?? block.type
  const link = /^https?:/.test(block.uri ?? '') ? { href: block.uri, target: '_blank', rel: 'noopener noreferrer' } : null
  return el('p', {}, el(link ? 'a' : 'code', { dir: 'ltr', ...link }, name))
}

// --- entries

export function show(entry, t, act, old) {
  return kinds[entry.kind]?.(entry, t, act, old) ?? old ?? el('div', { hidden: true })
}

const kinds = {
  user(entry, t, act, old) {
    const node = old ?? el('article', { class: 'user', 'aria-label': t.you }, el('div', { class: 'body' }))
    blocks(node.firstChild, entry.blocks, t, t.direction)
    return node
  },
  agent(entry, t, act, old) {
    const node = old ?? el('article', { class: 'agent' })
    blocks(node, entry.blocks, t, t.direction)
    return node
  },
  thought(entry, t, act, old) {
    const node = old ?? el('details', { class: 'thought' }, el('summary', {}, t.thought), el('div', {}))
    blocks(node.lastChild, entry.blocks, t, t.direction)
    return node
  },
  plan(entry, t) {
    return el('section', { class: 'plan' }, el('h2', {}, t.plan), el('ol', {}, entry.steps.map((step) => el('li', { class: step.status }, line(step.content, t.direction), el('span', { class: 'hidden' }, t.status[step.status] ?? '')))))
  },
  tool(entry, t, act, old) {
    const open = old?.open || entry.status === 'failed'
    const details = toolDetails(entry, t)
    const kind = t.tool[entry.tool] ?? t.tool.other
    const node = el('details', { class: `tool ${entry.status}`, open: !!open, 'data-tool': entry.id },
      el('summary', {}, icon(entry.tool), entry.title.startsWith(kind) ? null : el('span', { class: 'kind' }, kind), el('span', { class: 'title' }, title(entry, t)), el('span', { class: 'status' }, t.status[entry.status] ?? entry.status)),
      el('div', { class: 'more' }, details))
    const asked = old?.querySelector(':scope > .ask')
    if (asked) { node.append(asked); if (!asked.classList.contains('done')) node.open = true }
    return node
  },
  // The buttons sit in the card of the tool they are about.
  permission(entry, t, act, old) {
    const node = old ?? el('div', { hidden: true })
    const card = [...document.querySelectorAll('[data-tool]')].reverse().find((one) => one.dataset.tool === entry.tool)
    if (!card) return node
    const name = (option) => t.option[option.kind] ?? option.name
    const wants = t.ask[entry.wants] ?? t.ask.other
    const chosen = entry.options.find((option) => option.optionId === entry.answer)
    const box = entry.answer
      ? el('div', { class: 'ask done' }, chosen ? t.chosen(name(chosen)) : t.cancelled)
      : el('div', { class: 'ask', role: 'group', 'aria-label': wants },
        el('p', {}, wants),
        el('div', { class: 'buttons' }, entry.options.map((option) => el('button', { type: 'button', class: option.kind.startsWith('allow') ? (option.kind === 'allow_once' ? 'main' : '') : 'no', title: option.name, onclick: () => act('answer', { ask: entry.ask, option: option.optionId }) },
          el('span', {}, name(option)), sameWords(option.name, option.kind) ? null : el('small', {}, line(option.name))))))
    card.querySelector(':scope > .ask')?.remove()
    card.append(box)
    card.open = !entry.answer
    return node
  },
  question(entry, t, act) {
    if (entry.answer) return el('div', { class: 'end' }, entry.answer === 'accept' ? t.answered : entry.answer === 'decline' ? t.declined : t.cancelled)
    return entry.mode === 'url' ? linkQuestion(entry, t, act) : formQuestion(entry, t, act)
  },
  notice: (entry, t) => el('div', { class: `notice ${entry.severity}` }, el('strong', {}, line(entry.title, t.direction)), entry.description ? line(entry.description, t.direction) : null),
  end: (entry, t) => el('div', { class: 'end' }, t.end[entry.reason] ?? entry.reason),
  problem: (entry, t) => el('div', { class: 'notice error', role: 'alert' }, line(entry.message, t.direction)),
}

// "Allow once" next to «اسمح هذه المرة» says nothing new; "Yes, and do not ask again for npm test" does.
const usual = { allow_once: /^(?:allow|yes|approve|accept)(?: once)?$/i, allow_always: /^(?:always allow|allow always)$/i, reject_once: /^(?:reject|no|deny|cancel|decline)(?: once)?$/i, reject_always: /^(?:always reject|reject always|always deny|never)$/i }
const sameWords = (name, kind) => usual[kind]?.test(name.trim()) ?? true

/** Files of the project are named from its folder. */
function short(path, { root = '' }) {
  return path.startsWith(root) && /^[\\/]/.test(path.slice(root.length)) ? path.slice(root.length + 1) : path
}

function title(entry, t) {
  const text = entry.title.replace(/^`([^`]*)`$/, '$1')
  if (entry.tool === 'execute' || text !== entry.title) return el('code', { dir: 'ltr' }, text.replace(/`/g, ''))
  const direction = directionOf(text) ?? 'ltr'
  return el('span', { dir: direction }, text.split(/(`[^`]+`)/).map((part) => (part[0] === '`' && part.length > 2 ? el('code', { dir: 'ltr' }, part.slice(1, -1)) : plain(part, direction))))
}

function toolDetails(entry, t) {
  const out = []
  const command = commandOf(entry.input)
  if (command && command !== entry.title.replace(/^`([^`]*)`$/, '$1')) out.push(codeBlock(command, '', t))
  const shown = new Set(entry.content.filter((c) => c.type === 'diff').map((c) => c.path))
  const places = entry.locations.filter(({ path }) => !shown.has(path))
  if (places.length) out.push(el('ul', { class: 'places', dir: 'ltr' }, places.map(({ path, line: at }) => el('li', {}, el('code', { title: path }, at ? `${short(path, t)}:${at}` : short(path, t))))))
  for (const part of entry.content) {
    if (part.type === 'diff') out.push(changes(part, t))
    else if (part.type === 'content' && part.content.type === 'text') { const box = el('div', { class: 'text' }); markdown(box, part.content.text, t, 'ltr'); out.push(box) }
    else if (part.type === 'content') out.push(attachment(part.content))
  }
  if (!command && !entry.content.length && entry.input && typeof entry.input === 'object' && Object.keys(entry.input).length) out.push(el('details', { class: 'input' }, el('summary', {}, t.input), codeBlock(JSON.stringify(entry.input, null, 2), 'json', t)))
  return out
}

function commandOf(input) {
  const command = input?.command ?? input?.cmd
  if (Array.isArray(command)) return command.map((word) => (/^[\w@%+=:,./-]+$/.test(word) ? word : `'${String(word).replaceAll("'", "'\\''")}'`)).join(' ')
  return typeof command === 'string' ? command : null
}

// Files that people read as text: there each line runs in its own direction. Code always runs from the left.
const prose = /\.(?:md|mdx|markdown|txt|rst|adoc|srt|vtt|csv|tex|typ)$/i

function changes({ path, oldText, newText }, t) {
  const free = prose.test(path)
  const rows = diff(oldText ?? '', newText ?? '').map((row) => (row.type === 'gap'
    ? el('div', { class: 'gap', dir: t.direction }, t.gap(row.count))
    : el('div', { class: row.type }, el('span', { class: 'n' }, String(row.after ?? row.before)), el('code', free ? { dir: directionOf(row.text) ?? 'ltr' } : {}, free && directionOf(row.text) === 'rtl' ? plain(row.text, 'rtl') : row.text || ' '))))
  return el('div', { class: 'diff', dir: 'ltr' }, el('div', { class: 'code-head' }, el('span', { title: path }, short(path, t)), oldText === null || oldText === undefined ? el('span', { dir: t.direction }, t.newFile) : null), el('div', { class: 'rows', tabindex: '0' }, el('div', {}, rows)))
}

// --- questions

function linkQuestion(entry, t, act) {
  let host
  try { const url = new URL(entry.url); host = /^https?:$/.test(url.protocol) && url.host } catch { host = null }
  const answer = (action) => act('answer', { ask: entry.ask, action })
  return el('section', { class: 'question' }, el('h2', {}, t.question), el('p', {}, line(entry.message, t.direction)), host && el('p', {}, el('code', { dir: 'ltr' }, entry.url)),
    el('div', { class: 'buttons' }, host && el('a', { class: 'button main', href: entry.url, target: '_blank', rel: 'noopener noreferrer', onclick: () => answer('accept') }, t.openLink(host)), el('button', { type: 'button', class: 'no', onclick: () => answer('decline') }, t.decline)))
}

function formQuestion(entry, t, act) {
  const { properties = {}, required = [] } = entry.schema ?? {}
  const read = {}
  const fields = Object.entries(properties).map(([key, field]) => {
    const need = required.includes(key)
    const label = line(field.title ?? key, t.direction)
    const hint = field.description ? el('small', {}, line(field.description, t.direction)) : null
    const several = field.type === 'array'
    const choices = choicesOf(several ? field.items ?? {} : field)
    if (choices) {
      const given = [field.default ?? []].flat()
      const inputs = choices.map(({ value, name, about }) => [value, el('input', { type: several ? 'checkbox' : 'radio', name: `${entry.ask}-${key}`, checked: given.includes(value), required: need && !several }), name, about])
      read[key] = () => { const on = inputs.filter(([, input]) => input.checked).map(([value]) => value); return several ? on : on[0] }
      return el('fieldset', {}, el('legend', {}, label), hint, inputs.map(([, input, name, about]) => el('label', { class: 'choice' }, input, el('span', {}, line(name, t.direction), about ? el('small', {}, line(about, t.direction)) : null))))
    }
    if (field.type === 'boolean') {
      const input = el('input', { type: 'checkbox', checked: field.default === true })
      read[key] = () => input.checked
      return el('label', { class: 'choice' }, input, el('span', {}, label, hint))
    }
    const number = field.type === 'number' || field.type === 'integer'
    const input = number
      ? el('input', { type: 'number', step: field.type === 'integer' ? '1' : 'any', min: text(field.minimum), max: text(field.maximum), value: text(field.default), required: need })
      : el('input', { type: field.format === 'email' ? 'email' : field.format === 'uri' ? 'url' : field.format === 'date' ? 'date' : 'text', minlength: text(field.minLength), maxlength: text(field.maxLength), value: text(field.default), required: need, dir: 'auto' })
    read[key] = () => (input.value === '' ? undefined : number ? Number(input.value) : input.value)
    return el('label', { class: 'field' }, label, hint, input)
  })
  const send = (event) => {
    event.preventDefault()
    const content = {}
    for (const [key, value] of Object.entries(read)) { const given = value(); if (given !== undefined) content[key] = given }
    act('answer', { ask: entry.ask, action: 'accept', content })
  }
  return el('form', { class: 'question', onsubmit: send }, el('h2', {}, t.question), el('p', {}, line(entry.message, t.direction)), fields,
    el('div', { class: 'buttons' }, el('button', { class: 'main' }, t.accept), el('button', { type: 'button', class: 'no', onclick: () => act('answer', { ask: entry.ask, action: 'decline' }) }, t.decline)))
}

const text = (value) => (value === undefined || value === null ? undefined : String(value))

function choicesOf(field) {
  const named = field.oneOf ?? field.anyOf
  if (named?.every((one) => 'const' in one)) return named.map((one) => ({ value: one.const, name: one.title ?? String(one.const), about: one.description }))
  return field.enum?.map((value, i) => ({ value, name: field.enumNames?.[i] ?? String(value) })) ?? null
}
