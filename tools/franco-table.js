// Writes src/franco-table.js from the letter tables of ArabyBot's franco-arabic: node tools/franco-table.js <franco.js> src/franco-table.js
const fs = require('fs');
const text = fs.readFileSync(process.argv[2], 'utf8');
const table = (name) => {
  const from = text.indexOf('var ' + name + ' = {');
  const body = text.slice(text.indexOf('{', from), text.indexOf('\n  };', from) + 4);
  return new Function('return ' + body)();
};
const fold = (s) => s.replace(/[آأإٱ]/g, 'ا').replace(/[ىئ]/g, 'ي').replace(/ؤ/g, 'و').replace(/ة/g, 'ه');
const line = (t) => Object.keys(t).map((k) => {
  const best = {};
  t[k].forEach(([ar, cost]) => { const f = fold(ar); if (best[f] === undefined || best[f] > cost) { best[f] = cost; } });
  return k + ' ' + Object.keys(best).map((f) => f + Math.round(best[f] * 100)).join(' ');
}).join('|');
const out = ['any', 'start', 'end'].map((n, i) => `  ${n}: "${line(table(['C', 'START', 'END'][i]))}",`).join('\n');
fs.writeFileSync(process.argv[3], `'use strict';\n// Made by tools/franco-table.js. Do not edit by hand.\nmodule.exports = {\n${out}\n};\n`);
