// Markdown as a small tree: a string, or [tag, attributes, ...children]. HTML in the text stays text.

const safeLink = /^(?:https?:\/\/|mailto:)/i

function inline(text) {
  const out = []
  let plain = ''
  const flush = () => { if (plain) out.push(plain); plain = '' }
  const push = (node) => { flush(); out.push(node) }
  let i = 0
  while (i < text.length) {
    const rest = text.slice(i)
    let m
    if ((m = /^\\([!-/:-@[-`{-~])/.exec(rest))) plain += m[1]
    else if ((m = /^(`+)(?!`)([\s\S]*?[^`])\1(?!`)/.exec(rest))) push(['code', {}, /^ .*\S.* $/.test(m[2]) ? m[2].slice(1, -1) : m[2]])
    else if ((m = /^!?\[((?:[^[\]\\]|\\.|\[[^[\]]*\])*)\]\(\s*<?([^\s()<>]*(?:\([^\s()<>]*\)[^\s()<>]*)*)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/.exec(rest))) {
      // a picture is shown as a link: nothing is loaded from outside without a click
      const label = m[1] ? inline(m[1]) : [m[2]]
      if (safeLink.test(m[2])) push(['a', { href: m[2] }, ...label])
      else if (rest[0] === '!') push(['code', {}, m[2]])
      else push(['span', { title: m[2] }, ...label])
    } else if ((m = /^<((?:https?:\/\/|mailto:)[^\s<>]+)>/i.exec(rest))) push(['a', { href: m[1] }, m[1]])
    else if ((m = /^https?:\/\/[^\s<>`"«»]+/i.exec(rest)) && !/\w$/.test(text.slice(0, i))) {
      let url = m[0].replace(/[.,;:!?،؛؟'*_~]+$/u, '')
      while (url.endsWith(')') && url.split(')').length > url.split('(').length) url = url.slice(0, -1)
      push(['a', { href: url }, url])
      i += url.length
      continue
    } else if ((m = /^(\*\*\*|\*\*|\*|___|__|_|~~)(?=\S)/.exec(rest))) {
      const mark = m[1]
      const close = closing(text, i + mark.length, mark, i)
      if (close > 0) {
        const inner = inline(text.slice(i + mark.length, close))
        if (mark === '~~') push(['del', {}, ...inner])
        else if (mark.length === 3) push(['strong', {}, ['em', {}, ...inner]])
        else push([mark.length === 2 ? 'strong' : 'em', {}, ...inner])
        i = close + mark.length
        continue
      }
      plain += mark
      i += mark.length
      continue
    } else if ((m = /^(?: {2,}|\\)\n/.exec(rest))) push(['br', {}])
    else m = [rest[0]], plain += rest[0]
    i += m[0].length
  }
  flush()
  return out
}

// Where a mark such as ** ends, or -1. An underscore inside a word is no mark: snake_case.
function closing(text, from, mark, start) {
  const word = /[\p{L}\p{N}]/u
  if (mark[0] === '_' && start > 0 && word.test(text[start - 1])) return -1
  for (let i = from; i < text.length; i++) {
    if (text[i] === '\\') { i++; continue }
    if (text[i] === '`') {
      const ticks = /^`+/.exec(text.slice(i))[0]
      const end = text.indexOf(ticks, i + ticks.length)
      if (end > 0) i = end + ticks.length - 1
      continue
    }
    if (!text.startsWith(mark, i)) continue
    if (/\s/.test(text[i - 1]) || i === from) continue
    if (mark.length === 1 && (text[i + 1] === mark || text[i - 1] === mark)) { while (text[i + 1] === mark) i++; continue }
    if (mark[0] === '_' && word.test(text[i + mark.length] || '')) continue
    return i
  }
  return -1
}

const fence = /^( {0,3})(`{3,}|~{3,})\s*([^`\s]*)[^`]*$/
const heading = /^ {0,3}(#{1,6})(?:\s+(.*?))?(?:\s+#+)?\s*$/
const rule = /^ {0,3}(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/
const item = /^( *)([-*+]|[0-9٠-٩]{1,9}[.)])(?:\s+(.*)|\s*)$/
const divider = /^ {0,3}\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/
const latin = (digits) => digits.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660)

function cells(line) {
  const out = ['']
  const row = line.trim().replace(/^\|/, '')
  let ticks = false
  for (let i = 0; i < row.length; i++) {
    if (row[i] === '\\' && row[i + 1] === '|') { out[out.length - 1] += '|'; i++; continue }
    if (row[i] === '`') ticks = !ticks
    if (row[i] === '|' && !ticks) out.push('')
    else out[out.length - 1] += row[i]
  }
  if (out.length > 1 && !out[out.length - 1].trim()) out.pop()
  return out.map((cell) => cell.trim())
}

function blocks(lines) {
  const out = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    let m
    if (!line.trim()) { i++; continue }
    if ((m = fence.exec(line))) {
      const [, indent, mark, language] = m
      const body = []
      const end = new RegExp(`^ {0,3}${mark[0]}{${mark.length},}\\s*$`)
      for (i++; i < lines.length && !end.test(lines[i]); i++) body.push(lines[i].replace(new RegExp(`^ {0,${indent.length}}`), ''))
      i++
      out.push(['pre', language ? { language } : {}, ['code', {}, body.join('\n')]])
    } else if ((m = heading.exec(line))) {
      out.push([`h${m[1].length}`, {}, ...inline(m[2] || '')])
      i++
    } else if (rule.test(line)) {
      out.push(['hr', {}])
      i++
    } else if (/^ {0,3}>/.test(line)) {
      const body = []
      while (i < lines.length && lines[i].trim() && (/^ {0,3}>/.test(lines[i]) || !startsBlock(lines[i]))) body.push(lines[i++].replace(/^ {0,3}> ?/, ''))
      out.push(['blockquote', {}, ...blocks(body)])
    } else if (item.test(line)) {
      const [node, next] = list(lines, i)
      out.push(node)
      i = next
    } else if (line.includes('|') && i + 1 < lines.length && divider.test(lines[i + 1]) && lines[i + 1].includes('-') && cells(line).length === cells(lines[i + 1]).length) {
      const head = cells(line)
      const align = cells(lines[i + 1]).map((c) => (/^:.*:$/.test(c) ? 'center' : /:$/.test(c) ? 'end' : ''))
      const row = (tag, values) => ['tr', {}, ...head.map((_, n) => [tag, align[n] ? { align: align[n] } : {}, ...inline(values[n] || '')])]
      const body = []
      for (i += 2; i < lines.length && lines[i].trim() && lines[i].includes('|'); i++) body.push(row('td', cells(lines[i])))
      out.push(['table', {}, ['thead', {}, row('th', head)], ['tbody', {}, ...body]])
    } else {
      const body = [line]
      for (i++; i < lines.length && lines[i].trim() && !startsBlock(lines[i]); i++) body.push(lines[i])
      out.push(['p', {}, ...inline(body.map((l) => l.replace(/^\s+/, '')).join('\n').trimEnd())])
    }
  }
  return out
}

const startsBlock = (line) => fence.test(line) || heading.test(line) || rule.test(line) || /^ {0,3}>/.test(line) || (item.test(line) && !/^ {4,}/.test(line))

function list(lines, i) {
  const first = item.exec(lines[i])
  const indent = first[1].length
  const ordered = /[0-9٠-٩]/.test(first[2])
  const number = ordered ? Number(latin(first[2].slice(0, -1))) : 1
  const node = [ordered ? 'ol' : 'ul', number !== 1 ? { start: number } : {}]
  let loose = false
  while (i < lines.length) {
    const m = item.exec(lines[i])
    if (!m || m[1].length < indent || m[1].length > indent + 1 || /[0-9٠-٩]/.test(m[2]) !== ordered || rule.test(lines[i])) break
    const inner = m[1].length + m[2].length + 1
    const body = [m[3] || '']
    for (i++; i < lines.length; i++) {
      const line = lines[i]
      if (!line.trim()) {
        const next = lines.slice(i).find((l) => l.trim())
        if (next === undefined || (/^ */.exec(next)[0].length < Math.min(inner, indent + 2) && !(item.exec(next) && item.exec(next)[1].length >= indent))) break
        if (/^ */.exec(next)[0].length >= Math.min(inner, indent + 2)) body.push('')
        else { i++; while (!lines[i].trim()) i++; loose = true; break }
        continue
      }
      const deep = /^ */.exec(line)[0].length
      if (deep >= Math.min(inner, indent + 2)) body.push(line.slice(Math.min(deep, inner)))
      else if (item.test(line) || startsBlock(line) || body[body.length - 1] === '') break
      else body.push(line)
    }
    let task
    body[0] = body[0].replace(/^\[([ xX])\]\s+/, (_, x) => { task = x !== ' '; return '' })
    let children = blocks(body)
    // the text of a short list item needs no paragraph around it
    if (children[0] && children[0][0] === 'p') children = [...children[0].slice(2), ...children.slice(1)]
    node.push(['li', task === undefined ? {} : { task }, ...children])
    if (i < lines.length && !lines[i].trim()) break
  }
  if (loose) node[1].loose = true
  return [node, i]
}

export function parse(markdown) {
  return blocks(String(markdown).replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n'))
}

/** The words of a tree without the marks: what the direction is counted on. */
export function textOf(node) {
  if (typeof node === 'string') return node
  if (node[0] === 'code' || node[0] === 'pre') return ' '
  return node.slice(2).map(textOf).join(node[0] === 'tr' || node[0] === 'ul' || node[0] === 'ol' || node[0] === 'tbody' || node[0] === 'table' ? ' ' : '')
}
