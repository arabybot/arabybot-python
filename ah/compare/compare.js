// Writes names in many scripts and compares the answers of this package with those of Node (as browsers do it) and of the
// idna library for Python (IDNA 2008). Run: elm make Main.elm --output=elm.js && node compare.js
const { execFileSync } = require('child_process')
const fs = require('fs')
const { domainToASCII, domainToUnicode } = require('url')
const { Elm } = require('./elm.js')

let seed = Number(process.argv[2] || 2026)
const random = (n) => {
  seed = (seed * 48271) % 2147483647
  return seed % n
}
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i))
const scripts = {
  latin: [...range(0x61, 0x7a), ...range(0x41, 0x5a), ...range(0xc0, 0x17f), ...range(0x1e00, 0x1eff)],
  marks: [...'aeiouycsn', ...range(0x300, 0x314), ...range(0x323, 0x331)],
  greek: range(0x386, 0x3ce),
  cyrillic: range(0x400, 0x45f),
  arabic: [...range(0x620, 0x66f), ...range(0x671, 0x6d3), ...range(0x6f0, 0x6f9)],
  hebrew: range(0x5d0, 0x5ea),
  hindi: range(0x901, 0x96f),
  bengali: range(0x981, 0x9fb),
  tamil: range(0xb82, 0xbef),
  thai: range(0xe01, 0xe59),
  japanese: [...range(0x3041, 0x3096), ...range(0x3099, 0x309a), ...range(0x30a1, 0x30fc), ...range(0xff66, 0xff9f)],
  chinese: range(0x4e00, 0x9fa5),
  korean: range(0xac00, 0xd7a3),
  armenian: [...range(0x531, 0x556), ...range(0x561, 0x587)],
  lao: [...range(0xe81, 0xeb9), ...range(0xebb, 0xecd), ...range(0xed0, 0xedd)],
  georgian: [...range(0x10d0, 0x10f0), ...range(0x1c90, 0x1caf)],
}
const rightToLeft = /[\u05d0-\u06ef]/
const digits = [...'0123456789-']
const label = (letters) => {
  let text = ''
  for (let i = 1 + random(9); i > 0; i--) text += random(9) === 0 ? digits[random(11)] : letters[random(letters.length)]
  return text
}
const names = []
const kinds = Object.keys(scripts)
for (let i = 0; i < 40000; i++) {
  const first = scripts[kinds[i % kinds.length]]
  const second = random(3) === 0 ? scripts[kinds[random(kinds.length)]] : first
  names.push(label(first) + '.' + (random(2) === 0 ? 'com' : label(second)))
}

fs.writeFileSync('names.json', JSON.stringify(names))
const strict = JSON.parse(execFileSync('python3', ['strict.py'], { maxBuffer: 1 << 28 }))
const app = Elm.Main.init()
app.ports.answers.subscribe((answers) => {
  const count = { names: names.length, accepted: 0, refused: 0, betweenParts: 0 }
  const wrong = []
  answers.forEach(([ascii, text], i) => {
    const name = names[i]
    if (ascii) {
      count.accepted++
      if (domainToASCII(name) !== ascii) wrong.push([name, ascii, 'node: ' + domainToASCII(name)])
      if (domainToUnicode(ascii) !== text) wrong.push([name, text, 'node: ' + domainToUnicode(ascii)])
      if (strict[i] !== ascii) wrong.push([name, ascii, 'idna: ' + strict[i]])
    } else {
      count.refused++
      // Arabic vowel signs are refused here only. Node reads 1.2 as the server 1.0.0.2.
      const vowelSign = /[\u0610-\u061a\u064b-\u065f\u0670]/.test(name.normalize('NFC'))
      const own = vowelSign || domainToASCII(name) === '' || /^No domain name ends/.test(text)
      // In a name with a part from right to left the other parts have rules as well (RFC 5893). Both libraries look at each
      // part alone.
      const [part, other] = name.split('.').sort((a) => (rightToLeft.test(a) ? 1 : -1))
      if (/^“[^”]*” mixes writing/.test(text) && rightToLeft.test(other) && !rightToLeft.test(part)) {
        count.betweenParts++
        return
      }
      if (!strict[i].startsWith('no:') && !own) wrong.push([name, text, 'idna: ' + strict[i]])
    }
  })
  console.log(JSON.stringify(count))
  console.log(wrong.length + ' answers differ')
  for (const line of wrong.slice(0, 40)) console.log(line.join(' | '))
  process.exitCode = wrong.length ? 1 : 0
})
app.ports.names.send(names)
