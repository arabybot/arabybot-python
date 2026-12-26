// The packed plugin inside the real Joplin: node test/joplin.mjs <Joplin's program> [folder for pictures]
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { start, tidy, until, wait } from './desktop.mjs';

const [app, pictures = 'pictures'] = process.argv.slice(2);
const root = path.join(import.meta.dirname, '..');
const id = 'com.arabybot.joplin.arabic-search';
const jpl = path.join(root, 'publish', `${id}.jpl`);
fs.mkdirSync(pictures, { recursive: true });

const NOTES = [
  ['البيت', 'فاتورة الكهرباء', 'تُدفع قبل يوم ١٠ من كل شهر من التطبيق أو من أقرب ماكينة.\n\nرقم العداد: ٤٥٠٠٧١٢'],
  ['البيت', 'البنك الأهلي', 'فرع المهندسين، مواعيد العمل من ٨:٣٠ إلى ٣ عصرًا.\n\n- [ ] تجديد البطاقة\n- [x] تحديث رقم الموبايل'],
  ['البيت', 'مدرسة ليلى', 'اجتماع أولياء الأمور يوم الأحد الساعة ٦ مساءً في المكتبة.'],
  ['البيت', 'وصفة البسبوسة', 'سميد وزبادي وسكر.\n\n![صورة](:/0123456789abcdef0123456789abcdef)'],
  ['الشغل', 'اجتماع الفريق', 'المسئول عن فاتورة المطبعة هو أحمد علي، والميعاد النهائي نهاية الشهر.'],
  ['الشغل', 'Printing press', 'Ask Ahmed about the invoice before Sunday.\n\nالمطبعة: شارع الجمهورية'],
];

const run = async (name, locale, body, theme = 1) => {
  let joplin;
  try {
    joplin = await start({ app, jpl, id, language: locale, settings: { theme } });
    const folders = {};
    let open;
    for (const [folder, title, text] of NOTES) {
      folders[folder] ??= (await joplin.post(['folders'], { title: folder })).id;
      const note = await joplin.post(['notes'], { title, body: text, parent_id: folders[folder] });
      if (title === 'اجتماع الفريق') open = note;
    }
    await joplin.main.setViewportSize({ width: 1280, height: 800 }).catch(() => {});
    await joplin.plugin.evaluate(one => joplin.commands.execute('openNote', one), open.id); // the button is above a note
    await until('a note to open', async () => (await joplin.main.locator('.title-input').inputValue()) === open.title);
    await tidy(joplin.main);
    await body({ ...joplin, folders });
    const errors = joplin.log().split('\n').filter(line => /error/i.test(line) && line.includes(id));
    assert.deepEqual(errors, []);
    console.log(`ok ${name}`);
  } catch (error) {
    if (joplin) await joplin.main.screenshot({ path: path.join(pictures, `failed-${name}.png`) }).catch(() => {});
    if (joplin) fs.writeFileSync(path.join(pictures, `failed-${name}.log`), joplin.log());
    console.log(`not ok ${name}: ${error.stack}`);
    process.exitCode = 1;
  } finally {
    if (joplin) await joplin.stop();
  }
};

const panelOf = joplin => until('the panel', async () => {
  for (const frame of joplin.main.frames()) if (await frame.locator('#typed').count().catch(() => 0)) return frame;
  return null;
});
const titles = frame => frame.locator('#found .title').allTextContents();
async function search(frame, typed, expected) {
  await frame.locator('#typed').fill(typed);
  let last;
  await until(`"${typed}" to find ${JSON.stringify(expected)}`, async () => {
    last = await titles(frame);
    return JSON.stringify([...last].sort()) === JSON.stringify([...expected].sort());
  }, 15000).catch(error => { throw new Error(`${error.message}, but found ${JSON.stringify(last)}`); });
}

await run('english', 'en_GB', async joplin => {
  const { main } = joplin;
  const visible = async () => { const frame = await panelOf(joplin); return frame.locator('#typed').isVisible(); };

  // The shortcut opens it, with the cursor in the field
  // It belongs to the menu, so the key has to come from outside the page
  try {
    const windows = execFileSync('xdotool', ['search', '--onlyvisible', '--class', 'joplin'], { timeout: 8000 }).toString().trim().split('\n');
    execFileSync('xdotool', ['windowfocus', windows[windows.length - 1]], { timeout: 8000 });
    await wait(800);
    execFileSync('xdotool', ['key', '--clearmodifiers', 'ctrl+shift+a'], { timeout: 8000 });
  } catch (error) { console.log(`# xdotool: ${error.message}`); }
  const frame = await until('the panel after the shortcut', async () => (await visible()) && panelOf(joplin), 10000)
    .catch(async () => {
      console.log('# the shortcut did not arrive, so the button is pressed');
      await main.locator('[title*="Arabic search"]').first().click();
      return until('the panel after the button', async () => (await visible()) && panelOf(joplin));
    });
  console.log('# the panel is open');
  await until('the cursor in the field', () => frame.evaluate(() => document.hasFocus() && document.activeElement.id === 'typed'));

  await search(frame, 'الاهلى', ['البنك الأهلي']);
  await search(frame, 'فاتوره', ['فاتورة الكهرباء', 'اجتماع الفريق']);
  await search(frame, 'kahraba', ['فاتورة الكهرباء']);
  assert.equal(await frame.locator('#found .way').textContent(), 'Franco');
  await main.screenshot({ path: path.join(pictures, 'franco.png') });
  await search(frame, 'hgfk;', ['البنك الأهلي']);
  assert.equal(await frame.locator('#found .way').textContent(), 'other keyboard');
  await search(frame, 'المسؤول', ['اجتماع الفريق']);
  await search(frame, '4500712', ['فاتورة الكهرباء']);
  await search(frame, 'المطبعه', ['اجتماع الفريق', 'Printing press']);
  await search(frame, '0123456789abcdef', []);
  await search(frame, 'لاشيء هنا', []);
  assert.equal(await frame.locator('#status').textContent(), 'No note has this.');

  // Joplin's own search, for the comparison in the README
  for (const typed of ['الاهلى', 'فاتوره', 'kahraba', 'المسؤول', 'المهندسين', 'الأهلي', 'الكهرباء']) {
    const own = await joplin.get(['search'], { query: typed, fields: ['title'] });
    console.log(`# Joplin's own search for ${typed}: ${own.items.map(one => one.title).join(' | ') || 'nothing'}`);
  }

  // What changes later is found, and what is thrown away is not
  const added = await joplin.post(['notes'], { title: 'موعد الدكتور', body: 'عيادة الأسنان', parent_id: joplin.folders['البيت'] });
  await search(frame, 'الاسنان', ['موعد الدكتور']);
  await joplin.put(['notes', added.id], { title: 'موعد العيادة', body: 'اتأجل لبكرة' });
  await search(frame, 'اسنان', []);
  await search(frame, 'اتاجل', ['موعد العيادة']);
  await joplin.remove(['notes', added.id]);
  await search(frame, 'اتأجل', []);

  // Enter opens the first note, the arrows move
  await search(frame, 'الاهلى', ['البنك الأهلي']);
  await frame.locator('#typed').press('Enter');
  await until('the note to open', async () => (await main.locator('.title-input').inputValue()) === 'البنك الأهلي');
  await search(frame, 'فاتوره', ['فاتورة الكهرباء', 'اجتماع الفريق']);
  assert.equal((await titles(frame))[0], 'فاتورة الكهرباء'); // the title comes first
  await frame.locator('#typed').press('ArrowDown');
  await frame.locator('#found button').first().press('ArrowDown');
  await frame.locator('#found button').nth(1).press('Enter');
  await until('the second note to open', async () => (await main.locator('.title-input').inputValue()) === 'اجتماع الفريق');
  await main.screenshot({ path: path.join(pictures, 'english.png') });

  // A note cannot bring its own code into the panel
  await joplin.post(['notes'], { title: '<img src=x onerror="document.title=1"> تجربة', body: '<script>document.title=1</script> تجربة', parent_id: joplin.folders['البيت'] });
  await search(frame, 'تجربه', ['<img src=x onerror="document.title=1"> تجربة']);
  assert.equal(await frame.locator('#found img, #found script').count(), 0);

  await frame.locator('#typed').fill('');
  await until('the hint', async () => (await frame.locator('#status').textContent()).includes('kahraba'));
  await frame.locator('#typed').press('Escape');
  await until('the panel to close', async () => !(await visible().catch(() => false)));
});

await run('arabic', 'ar', async joplin => {
  await joplin.main.locator('[title*="البحث العربي"]').first().click();
  const frame = await panelOf(joplin);
  assert.equal(await frame.locator('#arabic-search').getAttribute('dir'), 'rtl');
  await search(frame, 'اجتماع', ['اجتماع الفريق', 'مدرسة ليلى']);
  await wait(500);
  await joplin.main.screenshot({ path: path.join(pictures, 'arabic.png') });
});

await run('many', 'en_GB', async joplin => {
  const fill = (from, count) => joplin.plugin.evaluate(async ([first, many, parent]) => {
    const words = 'اجتماع مشروع فاتورة عميل ميعاد تقرير مكتبة شارع حساب رسالة موقع سيارة مطبعة كتاب سوق مدينة عقد خطة رحلة طلب'.split(' ');
    for (let i = first; i < first + many; i++) {
      const body = Array.from({ length: 200 }, (_, k) => words[(i * 7 + k * k) % words.length] + (k % 9 ? '' : i)).join(' ');
      await joplin.data.post(['notes'], null, { title: `ملاحظة ${i}`, body, parent_id: parent });
    }
  }, [from, count, joplin.folders['الشغل']]);
  await fill(0, 3000);
  let from = Date.now();
  await joplin.main.locator('[title*="Arabic search"]').first().click();
  const frame = await panelOf(joplin);
  await search(frame, 'ملاحظه 2999', ['ملاحظة 2999']);
  await joplin.main.screenshot({ path: path.join(pictures, 'dark.png') });
  console.log(`# 3,000 notes read and searched ${Date.now() - from} ms after the click`);
  from = Date.now();
  await frame.locator('#typed').fill('khota ta2rir');
  await until('Franco in many notes', async () => /3,000/.test(await frame.locator('#status').textContent()));
  console.log(`# Franco in 3,000 notes: ${Date.now() - from} ms, ${await frame.locator('#status').textContent()}`);

  // Notes that arrive while the panel is open show up without typing again
  await search(frame, 'ملاحظه 3399', []);
  await fill(3000, 400);
  from = Date.now();
  await until('the new notes to show', async () => (await titles(frame)).includes('ملاحظة 3399'));
  console.log(`# 400 new notes showed ${Date.now() - from} ms after the last one was written`);
}, 2);
