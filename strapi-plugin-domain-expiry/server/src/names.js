import { domainToASCII } from 'node:url';

const PART = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;
// The last part has a letter in it, unlike "192.0.2.1".
const ENDING = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/;

/** The name in a line as { shown, ascii }: "https://Example.com/shop" gives example.com. Nothing when there is none. */
export function nameIn(line) {
  const host = line.trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/[/?#:].*$/s, '').replace(/\.$/, '').normalize('NFC').toLowerCase();
  const ascii = domainToASCII(host);
  const parts = ascii.split('.');
  if (ascii.length > 253 || parts.length < 2 || !parts.every(part => PART.test(part)) || !ENDING.test(parts.at(-1))) return null;
  return { shown: host, ascii };
}

/** Reads names written on lines of their own, or with commas. Gives { names, wrong }: what is not a name is not left out in silence. */
export function namesIn(text) {
  const names = new Map();
  const wrong = [];
  for (const line of String(text).split(/[\s,;،؛]+/).filter(Boolean)) {
    const name = nameIn(line);
    if (name) names.set(name.ascii, name);
    else wrong.push(line.slice(0, 80));
  }
  return { names: [...names.values()], wrong };
}
