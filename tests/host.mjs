// host.mjs: a stand-in for the Stream Deck program. A WebSocket server in a few lines (text frames only), and a walk through a plugin.
import { createServer } from 'node:http'; import { createHash } from 'node:crypto'; import { spawn } from 'node:child_process';
export async function host(plugin, id, { env = {}, memory = {} } = {}) {
  const heard = [], waiting = []; let socket;
  const server = createServer();
  const send = m => { const d = Buffer.from(JSON.stringify(m)); const h = d.length < 126 ? Buffer.from([0x81, d.length]) : d.length < 65536 ? Buffer.from([0x81, 126, d.length >> 8, d.length & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 0x81; b[1] = 127; b.writeBigUInt64BE(BigInt(d.length), 2); return b; })(); socket.write(Buffer.concat([h, d])); };
  const take = m => { heard.push(m); for (const w of [...waiting]) if (w.test(m)) { waiting.splice(waiting.indexOf(w), 1); w.go(m); } if (m.event === 'getGlobalSettings') send({ event: 'didReceiveGlobalSettings', payload: { settings: memory } }); if (m.event === 'setGlobalSettings') memory = m.payload; };
  server.on('upgrade', (q, s) => {
    socket = s; s.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`);
    let left = Buffer.alloc(0), whole = [];
    s.on('error', () => {}); s.on('data', d => { left = Buffer.concat([left, d]); for (;;) { if (left.length < 2) return; let n = left[1] & 127, at = 2; if (n === 126) { if (left.length < 4) return; n = left.readUInt16BE(2); at = 4; } else if (n === 127) { if (left.length < 10) return; n = Number(left.readBigUInt64BE(2)); at = 10; } if (left.length < at + 4 + n) return; const mask = left.subarray(at, at + 4), body = Buffer.from(left.subarray(at + 4, at + 4 + n)).map((b, i) => b ^ mask[i % 4]), code = left[0] & 15, last = left[0] & 128; left = left.subarray(at + 4 + n); if (code === 1 || code === 0) { whole.push(body); if (last) { take(JSON.parse(Buffer.concat(whole).toString())); whole = []; } } } });
  });
  await new Promise(go => server.listen(0, '127.0.0.1', go));
  const errors = [], child = spawn(process.execPath, [plugin, '-port', String(server.address().port), '-pluginUUID', id, '-registerEvent', 'registerPlugin', '-info', JSON.stringify({ application: { version: '7.1.0', platform: 'windows' }, devices: [] })], { env: { ...process.env, ...env } });
  child.stderr.on('data', d => errors.push(String(d))); child.stdout.on('data', d => errors.push(String(d)));
  const next = (test, ms = 15000) => { const old = heard.find(m => !m.seen && test(m)); if (old) { old.seen = true; return Promise.resolve(old); } return new Promise((go, stop) => { const w = { test, go: m => { m.seen = true; clearTimeout(t); go(m); } }; const t = setTimeout(() => { waiting.splice(waiting.indexOf(w), 1); stop(new Error('nothing heard: ' + test)); }, ms); waiting.push(w); }); };
  await next(m => m.event === 'registerPlugin' && m.uuid === id);
  const event = (name, action, context, payload = {}) => send({ event: name, action: `${id}.${action}`, context, device: 'D', payload: { settings: {}, controller: 'Keypad', coordinates: { column: 0, row: 0 }, isInMultiAction: false, ...payload } });
  return { heard, errors, next, send, event, memory: () => memory, picture: m => Buffer.from(m.payload.image.split(',')[1], 'base64').toString(), end: () => new Promise(go => { child.on('exit', code => { server.close(); go(code); }); socket.end(); }) };
}
let right = 0, wrong = 0; export const is = (name, ok, more = '') => { if (ok) right++; else { wrong++; console.log('WRONG', name, String(more).slice(0, 400)); } }; export const sum = () => { console.log(right, 'right', wrong, 'wrong'); process.exitCode = wrong ? 1 : 0; };
