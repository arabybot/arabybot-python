import { Phones } from './phones/phones.js';
import regions from './phones/regions.json' with { type: 'json' };

const phones = new Phones(regions);
export const LINK = /^https:\/\/wa\.me\/(\d{7,15})(?:\?text=([^\s'"()*<>]+))?$/;
const TEXT = '?text=';

/** What the editor typed, from the text that is saved: a link, or a number that is not finished yet. */
export function read(value) {
  const link = LINK.exec(value ?? '');
  if (link) return { number: `+${link[1]}`, message: decode(link[2] ?? '') };
  const [number, ...message] = String(value ?? '').split(TEXT);
  return { number, message: decode(message.join(TEXT)) };
}

/**
 * The link for a number and a message, with the reason when there is none.
 * An unfinished number is kept as it is, and the record is not saved with it.
 */
export function write({ number, message }, country) {
  const text = message.trim() ? TEXT + encode(message) : '';
  if (!number.trim()) return { value: text, problem: text ? 'empty' : null };
  const phone = phones.read(number, regions[country] ? country : undefined);
  if (phone) return { value: `https://wa.me/${phone.digits}${text}`, region: phone.region, problem: null };
  const abroad = /^[(\s]*(?:\+|00|\u0660\u0660)/.test(number);
  return { value: number + text, problem: abroad ? 'abroad' : regions[country] ? 'country' : 'plus' };
}

// The quote and the brackets are left alone by encodeURIComponent, and end the link early in HTML and Markdown.
function encode(message) {
  return encodeURIComponent(message.replace(/\p{Cs}/gu, '')).replace(/['()*]/g, sign => `%${sign.charCodeAt(0).toString(16).toUpperCase()}`);
}

function decode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
