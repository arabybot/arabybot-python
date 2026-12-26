'use strict';
// The words of a note without the parts that nobody would search for: addresses of pictures inside Joplin, HTML tags, embedded files.

const HTML = 2; // Joplin's number for a note that was saved from the web as HTML
const MOST = 1000000;
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function plain(body, language) {
  let text = body || '';
  if (text.includes('base64,')) text = text.replace(/data:[a-z0-9.+/-]+;base64,[a-z0-9+/=\s]{40,}/gi, ' ');
  if (text.length > MOST) text = text.slice(0, MOST);
  if (text.includes(':/')) text = text.replace(/\]\(:\/[0-9a-f]{32}[^)\n]*\)/g, ']').replace(/:\/[0-9a-f]{32}/g, ' ');
  if (language === HTML) text = text.replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ');
  if (text.includes('&')) text = text.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]+));/gi, entity);
  return text;
}

function entity(all, decimal, hex, name) {
  if (name) return ENTITIES[name.toLowerCase()] || all;
  const code = decimal ? Number(decimal) : parseInt(hex, 16);
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
}

module.exports = { plain };
