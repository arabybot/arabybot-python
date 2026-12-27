import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, textOf } from '../public/markdown.js'
import { diff } from '../public/diff.js'

test('what agents write is read as Markdown', () => {
  const tree = parse('# عنوان\n\nسطر **مهم** و`code`\n\n- [x] تم\n- [ ] باقٍ\n\n| أ | ب |\n|---|--:|\n| 1 | 2 |\n\n```js\nlet a = "**x**"\n```')
  assert.deepEqual(tree.map(([tag]) => tag), ['h1', 'p', 'ul', 'table', 'pre'])
  assert.equal(tree[4][1].language, 'js')
  assert.deepEqual(tree[1][3], ['strong', {}, 'مهم'])
  // code says nothing about the direction of the sentence
  assert.equal(textOf(tree[1]), 'سطر مهم و ')
})

test('a block of code that is still being written is shown as code', () => {
  const [pre] = parse('```sh\nnpm te')
  assert.equal(pre[0], 'pre')
  assert.equal(pre[2][2], 'npm te')
})

test('HTML stays text and only web and mail links become links', () => {
  const flat = JSON.stringify(parse('<img src=x onerror=alert(1)> [a](javascript:alert(1)) [b](https://example.com) [c](data:text/html,x)'))
  assert.ok(flat.includes('<img src=x onerror=alert(1)>'))
  assert.equal((flat.match(/"href"/g) ?? []).length, 1)
  assert.ok(flat.includes('"href":"https://example.com"'))
})

test('a change is shown with the lines around it', () => {
  const before = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`).join('\n')
  const rows = diff(before, before.replace('line 10', 'line ten'))
  assert.deepEqual(rows.map(({ type }) => type), ['gap', 'same', 'same', 'same', 'out', 'in', 'same', 'same', 'same', 'gap'])
  assert.equal(rows[0].count, 6)
  assert.equal(rows[4].before, 10)
  assert.equal(rows[5].after, 10)
  assert.deepEqual(diff('', 'a\nb\n').map(({ type }) => type), ['in', 'in'])
  assert.deepEqual(diff('a\n', 'a\n').map(({ type }) => type), ['gap'])
})
