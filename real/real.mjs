// real.mjs: ArabyBot's plugin on a real Windows or Mac, with a real window, the real clipboard and real key presses
import { spawn, execFileSync } from 'node:child_process'; import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { host, is, sum } from '../tests/host.mjs';
const ID = 'com.arabybot.arabic-text-keys', pause = ms => new Promise(go => setTimeout(go, ms)), dir = mkdtempSync(join(tmpdir(), 'box')), mac = process.platform === 'darwin';
const h = await host(process.argv[2], ID); let put, now, clear;
if (mac) {
  const f = join(dir, 'box.txt'); writeFileSync(f, 'start'); execFileSync('open', ['-a', 'TextEdit', f]); await pause(6000);
  const js = (code, ...more) => execFileSync('/usr/bin/osascript', ['-l', 'JavaScript', '-e', code, ...more]).toString().trimEnd();
  put = async text => { js(`function run(a){const t=Application('TextEdit');t.activate();t.documents[0].text=a[0];delay(0.4);Application('System Events').keyCode(0,{using:'command down'});delay(0.3)}`, text); }; now = () => js(`Application('TextEdit').documents[0].text()`); clear = async () => put('');
} else {
  const w = spawn('powershell.exe', ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-File', 'real/window.ps1', dir], { stdio: 'inherit' }); process.on('exit', () => w.kill());
  for (let i = 0; i < 100 && !existsSync(join(dir, 'now.txt')); i++) await pause(200);
  put = async text => { writeFileSync(join(dir, 'next.txt'), text); for (let i = 0; i < 60 && existsSync(join(dir, 'next.txt')); i++) await pause(50); await pause(300); }; now = () => readFileSync(join(dir, 'now.txt'), 'utf8'); clear = async () => put('');
}
const times = [];
const press = async (action, c, settings, text, result = 'showOk') => { h.event('willAppear', action, c, { settings }); await put(text); const t = Date.now(); h.event('keyDown', action, c, { settings }); try { await h.next(m => m.context === c && m.event === result, 25000); } catch (e) { console.log(action, 'said', JSON.stringify(h.heard.slice(-3)).slice(0, 700)); return ''; } times.push(Date.now() - t); await pause(500); return now(); };
let got = await press('fix-keyboard-layout', 'a', { keyboard: 'windows' }, 'hgsghl ugd;l'); is('keyboard', got === 'السلام عليكم', got);
got = await press('fix-keyboard-layout', 'a2', { keyboard: 'windows' }, 'اثممخ'); is('keyboard back', got === 'hello', got);
got = await press('franco-to-arabic', 'b', {}, 'ezayak 3amel eh'); is('franco', /عامل/.test(got), got);
got = await press('amount-in-words', 'c', { money: 'SAR', keep: true }, '1,250.50'); is('amount', got === '1,250.50 (فقط ألف ومائتان وخمسون ريالًا سعوديًا وخمسون هللة لا غير)', got);
got = await press('clean-arabic-text', 'd', {}, 'مُحَمَّدٌ\nﻣﺮﺣﺒﺎ'); is('clean', got.replace(/\r/g, '') === 'محمد\nمرحبا', JSON.stringify(got));
got = await press('hijri-date', 'e', { form: 'numbers' }, 'x'); is('date', /^14\d\d\/\d\d\/\d\d$/.test(got), got);
got = await press('clean-arabic-text', 'f', {}, '', 'showAlert'); is('nothing selected', got === '', got);
got = await press('hijri-date', 'g', { after: 'copy', form: 'hijri' }, 'stay'); is('only copied', got === 'stay', got); h.event('willAppear', 'clean-arabic-text', 'i', { settings: { work: 'copied', digits: 'arabic' } }); h.event('keyDown', 'clean-arabic-text', 'i', { settings: { work: 'copied', digits: 'arabic' } }); await h.next(m => m.context === 'i' && m.event === 'showOk', 25000).catch(() => is('copied text', false, JSON.stringify(h.heard.slice(-2))));
console.log('ms', times.join(' ')); is('ends', await h.end() === 0); is('quiet', !h.errors.length, h.errors.join('').slice(0, 800)); sum(); process.exit();
