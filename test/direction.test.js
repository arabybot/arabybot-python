import test from 'node:test'
import assert from 'node:assert/strict'
import { directionOf, isolate } from '../public/direction.js'

test('the direction of a line follows its words, not its first letter', () => {
  for (const [text, direction] of [
    ['README.md ملف الشرح', 'rtl'],
    ['React و Vue مكتبتان لبناء الواجهات', 'rtl'],
    ['npm install ثبّت الحزم', 'rtl'],
    ['`npm run build` را اجرا کنید', 'rtl'],
    ['הרץ את npm test', 'rtl'],
    ['The word سلام means peace', 'ltr'],
    ['Fix the bug in src/db.js', 'ltr'],
    ['12:30 — 45%', null],
    ['src/db.js', null],
    ['', null],
  ]) assert.equal(directionOf(text), direction, text)
})

const marked = (text) => isolate(text).map(([part, ltr]) => (ltr ? `⟦${part}⟧` : part)).join('')

test('commands, names and numbers inside a right-to-left line stay together', () => {
  for (const [text, shown] of [
    ['شغّل npm install --force الآن', 'شغّل ⟦npm install --force⟧ الآن'],
    ['شغّلت npm test -- --watch=false ونجحت (12/12).', 'شغّلت ⟦npm test -- --watch=false⟧ ونجحت (⟦12/12⟧).'],
    ['نفّذ cat a.txt | sort > b.txt الآن', 'نفّذ ⟦cat a.txt | sort > b.txt⟧ الآن'],
    ['استخدم cd .. && ls', 'استخدم ⟦cd .. && ls⟧'],
    ['اكتب git add . ثم git commit -m "fix"', 'اكتب ⟦git add .⟧ ثم ⟦git commit -m "fix"⟧'],
    ['ملف .env، فيرجع null.', 'ملف ⟦.env⟧، فيرجع ⟦null⟧.'],
    ['الدالة connect() ترجع null؟', 'الدالة ⟦connect()⟧ ترجع ⟦null⟧؟'],
    ['لغة C++ (السريعة)', 'لغة ⟦C++⟧ (السريعة)'],
    ['المكتبة (React) جاهزة', 'المكتبة (⟦React⟧) جاهزة'],
    ['في السطر src/app.js:12:5.', 'في السطر ⟦src/app.js:12:5⟧.'],
    ['React - مكتبة', '⟦React⟧ - مكتبة'],
    ['يوم 2026-12-27 الساعة 10:30 والحرارة -5', 'يوم ⟦2026-12-27⟧ الساعة ⟦10:30⟧ والحرارة ⟦-5⟧'],
    ['عدد 5 ملفات', 'عدد 5 ملفات'],
  ]) assert.equal(marked(text), shown)
})

test('nothing of the text is lost or added', () => {
  for (const text of ['شغّل "npm run build" (أو `make`) ثم [اقرأ](README.md)!', 'a) ب) c( د(', '"" \'\' () ... مثال :-)']) assert.equal(isolate(text).map(([part]) => part).join(''), text)
})
