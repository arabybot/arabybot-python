// A name in a text, but not the host in an email address, and not "page.html" in "example.com/page.html".
const LABEL = String.raw`[\p{L}\p{N}](?:[\p{L}\p{M}\p{N}\u200C-]{0,61}[\p{L}\p{M}\p{N}])?`;
const NAME = new RegExp(String.raw`(?<![\p{L}\p{M}\p{N}@./_-])(?:https?://)?((?:${LABEL}\.)+${LABEL})(?![\p{L}\p{M}\p{N}@_-])`, 'giu');
// The last part has a letter in it, unlike "1.2.60" and "192.0.2.1".
const ENDING = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/;

/**
 * The domain names in what the flow gave: a text, a list of texts, or items of a collection with the name in `field`.
 * "Renew https://Example.com/shop" gives example.com.
 */
export function namesIn(value, field = 'domain', id = null) {
  if (Array.isArray(value)) return unique(value.flatMap(one => namesIn(one, field)));
  if (value && typeof value === 'object') return namesIn(value[field], field, value.id ?? null);
  if (typeof value !== 'string') return [];
  const found = [];
  for (const [, name] of value.matchAll(NAME)) {
    const shown = name.normalize('NFC').toLowerCase();
    const ascii = shown.split('.').map(toAscii).join('.');
    if (ascii.length <= 253 && ENDING.test(ascii.split('.').at(-1)) && ascii.split('.').every(label => /^[a-z0-9-]{1,63}$/.test(label))) {
      found.push({ shown, ascii, ...(id === null ? {} : { id }) });
    }
  }
  return unique(found);
}

function unique(names) {
  const seen = new Set();
  return names.filter(({ ascii }) => !seen.has(ascii) && seen.add(ascii));
}

/** One part of a name in the form registries know: "مثال" is "xn--mgbh0fb" (RFC 3492). */
export function toAscii(label) {
  if (/^[\x00-\x7f]*$/.test(label)) return label;
  const letters = Array.from(label, letter => letter.codePointAt(0));
  let out = letters.filter(code => code < 128).map(code => String.fromCharCode(code)).join('');
  const plain = out.length;
  let done = plain;
  if (plain) out += '-';

  for (let at = 128, delta = 0, bias = 72; done < letters.length; at++, delta++) {
    const next = Math.min(...letters.filter(code => code >= at));
    delta += (next - at) * (done + 1);
    at = next;
    for (const code of letters) {
      if (code < at) delta++;
      if (code !== at) continue;
      let rest = delta;
      for (let k = 36; ; k += 36) {
        const least = Math.min(Math.max(k - bias, 1), 26);
        if (rest < least) break;
        out += digit(least + ((rest - least) % (36 - least)));
        rest = Math.floor((rest - least) / (36 - least));
      }
      out += digit(rest);
      bias = adapt(delta, done + 1, done === plain);
      delta = 0;
      done++;
    }
  }
  return 'xn--' + out;
}

const digit = value => String.fromCharCode(value + (value < 26 ? 97 : 22));

function adapt(delta, count, first) {
  let k = 0;
  for (delta = Math.floor(delta / (first ? 700 : 2)), delta += Math.floor(delta / count); delta > 455; k += 36) delta = Math.floor(delta / 35);
  return k + Math.floor((36 * delta) / (delta + 38));
}
