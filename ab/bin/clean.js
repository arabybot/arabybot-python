// Arabic text as it comes out of PDFs, web pages and chats, made plain again. Every step can be switched off.

const ARABIC = '\\u0600-\\u06ff\\u0750-\\u077f\\u08a0-\\u08ff';
const EAST = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹';

export function clean(text, { marks = true, stretch = true, joined = true, hidden = true, spaces = true, commas = false, persian = false, digits = 'leave' } = {}) {
  let out = text.normalize('NFC');
  // The letters a PDF draws one by one: ﻣﺮﺣﺒﺎ is مرحبا.
  if (joined) out = out.replace(/[\ufb50-\ufd3d\ufd50-\ufdf9\ufe70-\ufefc]+/g, part => part.replace(/[\ufe70-\ufe7f]/g, sign => sign.normalize('NFKC').replace(/[ \u0640]/g, '')).normalize('NFKC'));
  if (hidden) out = out.replace(/[\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, '');
  if (marks) out = out.replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06dc\u06df-\u06e8\u06ea-\u06ed]/g, '');
  if (stretch) out = out.replace(/\u0640+/g, (line, at) => (at + line.length >= out.length || /[\s\d،.,؛:)\]]/.test(out[at + line.length])) && /ه$/.test(out.slice(0, at)) ? 'ـ' : '');
  if (persian) out = out.replace(/ک/g, 'ك').replace(/[یے]/g, 'ي').replace(/[ہھە]/g, 'ه');
  if (commas) {
    out = out.replace(new RegExp(`(?<=[${ARABIC}][)"»]?)\\s*([,;?])(?=\\s|$|[${ARABIC}])`, 'gm'), (all, sign) => ({ ',': '،', ';': '؛', '?': '؟' })[sign]);
  }
  if (digits === 'latin') out = out.replace(/[٠-٩]/g, sign => EAST.indexOf(sign)).replace(/[۰-۹]/g, sign => PERSIAN.indexOf(sign)).replace(/(?<=\d)٫(?=\d)/g, '.').replace(/(?<=\d)٬(?=\d)/g, ',').replace(/(?<=\d)٪/g, '%');
  if (digits === 'arabic') out = out.replace(/[۰-۹]/g, sign => PERSIAN.indexOf(sign)).replace(/(?<![\w.@/-])\d[\d.,]*(?![\w@/-])/g, number => number.replace(/(?<=\d)\.(?=\d)/g, '٫').replace(/(?<=\d),(?=\d)/g, '٬').replace(/\d/g, sign => EAST[sign]));
  if (spaces) {
    out = out.replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000\t]/g, ' ').replace(/ {2,}/g, ' ').replace(/ +$/gm, '').replace(/^ +/gm, '')
      .replace(new RegExp(`(?<=[${ARABIC}]) +(?=[،؛؟!.:](?:\\s|$))`, 'gm'), '').replace(/(\r?\n){3,}/g, '$1$1');
  }
  return out;
}
