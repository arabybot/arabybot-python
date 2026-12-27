// Which way a piece of text runs, and which words inside it have to be kept together.

const RTL = '\\u0590-\\u08ff\\ufb1d-\\ufdff\\ufe70-\\ufeff\\u{10800}-\\u{10fff}\\u{1e800}-\\u{1efff}'
const rtlLetter = new RegExp(`(?=[${RTL}])\\p{L}`, 'u')
const letter = /\p{L}/u

// Code, addresses and file names say nothing about the language of a sentence.
const code = /```[\s\S]*?(?:```|$)|`[^`\n]*`|https?:\/\/\S+|(?:[\w.@~-]*\/)+[\w.@-]*|\b[\w-]+\.[a-z]\w{0,9}\b|(?<!\S)--?[a-zA-Z][\w-]*/g

/**
 * 'rtl', 'ltr', or null when the text holds no words.
 * Counts words, so "README.md ملف الشرح" and "React و Vue مكتبتان" run from the right although they start in English.
 */
export function directionOf(text) {
  let rtl = 0
  let ltr = 0
  for (const word of String(text).replace(code, ' ').split(/[\s،؛؟,;:!?()[\]{}"'«»|]+/u)) {
    if (rtlLetter.test(word)) rtl++
    else if (letter.test(word)) ltr++
  }
  if (!rtl && !ltr) return null
  return rtl >= (rtl + ltr) * 0.3 ? 'rtl' : 'ltr'
}

// Words in Latin letters together with the signs that belong to them: --force, C++, foo(), src/app.js:12, @scope/name.
// A space joins two of them, so an English name of several words stays in order, and so does a command with a lone sign
// in it: npm test -- --watch, cat a.txt | sort. Numbers with signs are kept too:
// without that, 2026-12-27 and 10/3 turn round after an Arabic letter.
const token = '[!-~]*[A-Za-z][!-~]*'
const number = '[+-]?\\d[\\d.,]*(?:[-/+*=:]\\d[\\d.,]*)+|[+-]\\d[\\d.,]*'
// git add . and cd .. end in a sign of their own.
const next = ' (?:[-+*/=<>&|.~]{1,3} )*[!-~]*[A-Za-z0-9][!-~]*'
const run = new RegExp(`${token}(?:${next})*(?: \\.{1,2}(?![!-~]))?|${number}`, 'g')
const pairs = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" }
const count = (text, sign) => text.split(sign).length - 1

/**
 * Cuts text of a right-to-left line into plain parts and parts that must be shown left to right:
 * [['شغّل ', false], ['npm install --force', true], [' الآن', false]]
 */
export function isolate(text) {
  const out = []
  const add = (part, ltr) => {
    if (!part) return
    const last = out[out.length - 1]
    if (last && last[1] === ltr) last[0] += part
    else out.push([part, ltr])
  }
  let at = 0
  for (const found of text.matchAll(run)) {
    let from = found.index
    let to = from + found[0].length
    // a stop, a comma or a bracket around the words belongs to the sentence
    for (;;) {
      const part = text.slice(from, to)
      const first = part[0]
      const last = part[part.length - 1]
      if (/ \.{1,2}$/.test(part)) break
      if (/[.,;:!?]/.test(last)) to--
      else if (pairs[first] === last && !part.slice(1, -1).includes(last)) { from++; to-- }
      else if (pairs[first] && first !== pairs[first] && count(part, first) > count(part, pairs[first])) from++
      else if (/[)\]}]/.test(last) && count(part, last) > count(part, { ')': '(', ']': '[', '}': '{' }[last])) to--
      else if (/["']/.test(first) && count(part, first) % 2) from++
      else if (/["']/.test(last) && count(part, last) % 2) to--
      else break
    }
    add(text.slice(at, from), false)
    add(text.slice(from, to), true)
    at = to
  }
  add(text.slice(at), false)
  return out
}
