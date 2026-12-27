// What changed between two texts, line by line: [{ type: 'same' | 'out' | 'in' | 'gap', text, before, after }]
export function diff(before, after, around = 3) {
  const a = lines(before)
  const b = lines(after)
  let start = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start++
  let end = 0
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++
  const steps = [
    ...a.slice(0, start).map((text) => ['same', text]),
    ...middle(a.slice(start, a.length - end), b.slice(start, b.length - end)),
    ...a.slice(a.length - end).map((text) => ['same', text]),
  ]
  let left = 0
  let right = 0
  const all = steps.map(([type, text]) => ({ type, text, before: type === 'in' ? null : ++left, after: type === 'out' ? null : ++right }))
  const near = new Uint8Array(all.length)
  all.forEach(({ type }, i) => { if (type !== 'same') near.fill(1, Math.max(0, i - around), i + around + 1) })
  const out = []
  for (let i = 0; i < all.length; i++) {
    if (near[i]) { out.push(all[i]); continue }
    let to = i
    while (to < all.length && !near[to]) to++
    out.push({ type: 'gap', text: '', count: to - i })
    i = to - 1
  }
  return out
}

function lines(text) {
  if (!text) return []
  const out = text.replace(/\r\n/g, '\n').split('\n')
  if (out[out.length - 1] === '') out.pop()
  return out
}

function middle(a, b) {
  const whole = [...a.map((text) => ['out', text]), ...b.map((text) => ['in', text])]
  if (!a.length || !b.length || a.length * b.length > 4e6) return whole
  const width = b.length + 1
  const longest = new Uint32Array((a.length + 1) * width)
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      longest[i * width + j] = a[i] === b[j] ? longest[(i + 1) * width + j + 1] + 1 : Math.max(longest[(i + 1) * width + j], longest[i * width + j + 1])
    }
  }
  const steps = []
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { steps.push(['same', a[i]]); i++; j++ }
    else if (j === b.length || (i < a.length && longest[(i + 1) * width + j] >= longest[i * width + j + 1])) steps.push(['out', a[i++]])
    else steps.push(['in', b[j++]])
  }
  return steps
}
