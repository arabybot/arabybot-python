'use strict';

/** "https://Shop.Example.com/cart" becomes "shop.example.com"; what is not a domain becomes "". Arabic names stay readable. */
function clean(text) {
  const name = String(text || '').trim().toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/^[^@/]*@/, '').split(/[/?#:]/)[0].replace(/^\*\./, '').replace(/\.$/, '');
  return ascii(name) ? name : '';
}

/** The same name the way registries know it: مثال.شبكة becomes xn--mgbh0fb.xn--ngbc5azd */
function ascii(name) {
  if (!name || /[\s,;<>"'()[\]{}|\\]/.test(name)) return '';
  let host;
  try { host = new URL(`http://${name}`).hostname; } catch { return ''; }
  return /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+([a-z]{2,}|xn--[a-z0-9-]+)$/.test(host) ? host : '';
}

/** Every domain in a text with one or more of them, without repeats. */
function list(text) {
  const names = new Map();
  for (const word of String(text || '').split(/[\s,;،؛]+/)) {
    const name = clean(word);
    if (name && !names.has(ascii(name))) names.set(ascii(name), name);
  }
  return [...names.values()];
}

/** The first domain in a title: "example.com, the bakery" is about example.com */
const inTitle = title => list(title)[0] || '';

module.exports = { clean, ascii, list, inTitle };
