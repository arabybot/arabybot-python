// The packed plugin inside the real Joplin: node test/joplin.mjs <Joplin's program> [folder for pictures] [live]
// The registries are made up, so that domains can be renewed and lost here; "live" asks the real ones once.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { start, tidy, until, wait, within } from './desktop.mjs';

const [app, pictures = 'pictures', live] = process.argv.slice(2);
const root = path.join(import.meta.dirname, '..');
const id = 'com.arabyhost.joplin.domain-expiry';
const jpl = path.join(root, 'publish', `${id}.jpl`);
const DAY = 86400000;
fs.mkdirSync(pictures, { recursive: true });

const domain = (days, more = {}) => ({
  objectClassName: 'domain',
  events: days === null ? [] : [{ eventAction: 'expiration', eventDate: new Date(Date.now() + days * DAY).toISOString() }],
  entities: [{ roles: ['registrar'], vcardArray: ['vcard', [['fn', {}, 'text', 'Example Registrar']]] }],
  nameservers: [{ ldhName: 'ns1.example.net' }, { ldhName: 'ns2.example.net' }],
  ...more,
});
const world = {
  'example.com': domain(200),
  'example.org': domain(12),
  'shop.co.uk': domain(400),
  'lost.com': domain(-20, { status: ['redemption period'] }),
  'xn--mgbh0fb.com': domain(90),
};
const asked = [];
async function registries(page) {
  const answer = (route, status, body) => route.fulfill({ status, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/rdap+json' }, body: JSON.stringify(body) });
  await page.route(/^https:\/\//, route => {
    const url = route.request().url();
    asked.push(url);
    if (url === 'https://data.iana.org/rdap/dns.json') return answer(route, 200, { services: [[['com', 'org', 'uk'], ['https://registry.example/']]] });
    const name = url.replace('https://registry.example/domain/', '');
    return world[name] ? answer(route, 200, world[name]) : answer(route, 404, {});
  });
}

const run = async (name, locale, body, { real } = {}) => {
  let joplin;
  try {
    joplin = await start({ app, jpl, id, language: locale });
    if (!real) await registries(joplin.plugin);
    await joplin.main.setViewportSize({ width: 1280, height: 800 }).catch(() => {});
    const folder = await joplin.post(['folders'], { title: locale === 'ar' ? 'الدومينات' : 'Domains' });
    await joplin.plugin.evaluate(one => joplin.commands.execute('openFolder', one), folder.id);
    await wait(500);
    await within(name, 180000, body({ ...joplin, folder }));
    const errors = joplin.log().split('\n').filter(line => /error/i.test(line) && line.includes(id));
    assert.deepEqual(errors, []);
    console.log(`ok ${name}`);
  } catch (error) {
    if (joplin) await joplin.main.screenshot({ path: path.join(pictures, `failed-${name}.png`), timeout: 10000 }).catch(() => {});
    if (joplin) fs.writeFileSync(path.join(pictures, `failed-${name}.log`), joplin.log());
    console.log(`not ok ${name}: ${error.stack}`);
    process.exitCode = 1;
  } finally {
    if (joplin) await joplin.stop();
  }
};

const command = (joplin, name) => joplin.plugin.evaluate(one => { joplin.commands.execute(one); }, name);
const frameWith = (joplin, selector) => until(selector, async () => {
  // A frame that has just gone never answers
  for (const frame of joplin.main.frames()) if (await within('a frame', 2000, frame.locator(selector).count()).catch(() => 0)) return frame;
  return null;
});
const press = (joplin, text) => joplin.main.locator('dialog button, .modal-dialog button, .dialog-modal-layer button, button').filter({ hasText: new RegExp(`^${text}$`) }).last().click();
// Joplin gives the frame its size a moment after the content is there
const whole = frame => until('a dialog as wide as what is in it', () => frame.evaluate(() => {
  const content = document.querySelector('.domain-expiry').getBoundingClientRect();
  return content.width >= 400 && content.left >= 0 && content.right <= innerWidth + 1 && content.bottom <= innerHeight + 1;
}));
const rowsOf = frame => frame.locator('tbody tr').evaluateAll(rows => rows.map(row => [...row.cells].map(cell => cell.innerText.replace(/\s+/g, ' ').trim())));
const FIELDS = ['id', 'title', 'body', 'is_todo', 'todo_due', 'todo_completed', 'updated_time'];
const notesOf = async joplin => Object.fromEntries((await joplin.get(['folders', joplin.folder.id, 'notes'], { fields: FIELDS })).items.map(note => [note.title, note]));
const morning = days => { const date = new Date(Date.now() + days * DAY); date.setHours(10, 0, 0, 0); return date.getTime(); };

async function add(joplin, text, button) {
  await command(joplin, 'domainExpiry.add');
  const form = await frameWith(joplin, '#domains');
  await form.locator('#domains').fill(text);
  return { form, done: async () => { await press(joplin, button); return frameWith(joplin, '.domain-expiry table'); } };
}

await run('english', 'en_GB', async joplin => {
  const { form, done } = await add(joplin, 'https://www.example.com/cart\nexample.org\nshop.co.uk\nlost.com\nnobody.com\nexample.com.eg', 'Add');
  assert.equal(await form.evaluate(() => document.activeElement.id), 'domains');
  await whole(form);
  await joplin.main.screenshot({ path: path.join(pictures, 'add.png') });
  const table = await done();
  await whole(table);
  await wait(5500); // the short message at the bottom goes away
  await joplin.main.screenshot({ path: path.join(pictures, 'result.png') });
  const rows = await rowsOf(table);
  console.log(`# ${JSON.stringify(rows)}`);
  assert.deepEqual(rows.map(row => row[2]), ['-20', '12', '200', '400', '–', '–']);
  assert.match(rows[0][0], /^lost\.com Expired and taken down/);
  await press(joplin, 'Close');
  console.log('# added');

  const notes = await notesOf(joplin);
  assert.deepEqual(Object.keys(notes).sort(), ['example.com', 'example.com.eg', 'example.org', 'lost.com', 'shop.co.uk']);
  assert.ok(Object.values(notes).every(note => note.is_todo === 1));
  assert.equal(notes['example.com'].todo_due, morning(170));
  assert.equal(notes['example.org'].todo_due, morning(1));
  assert.equal(notes['lost.com'].todo_due, morning(1));
  assert.equal(notes['example.com.eg'].todo_due, 0);
  assert.match(notes['example.com'].body, /^- \*\*Expires:\*\* \d+ \w+ \d{4}\n- \*\*Registrar:\*\* Example Registrar\n/);
  // Only the registry was asked, and only for the domains
  assert.ok(asked.every(url => /^https:\/\/(data\.iana\.org\/rdap\/dns\.json|registry\.example\/domain\/[a-z0-9.-]+)$/.test(url)), asked.join(' '));

  // Nothing changed at the registries: nothing changes in the notes
  const again = async () => {
    await command(joplin, 'domainExpiry.check');
    const frame = await frameWith(joplin, '.domain-expiry table');
    await wait(400);
    const list = await rowsOf(frame);
    await press(joplin, 'Close');
    await until('the dialog to close', async () => !(await Promise.all(joplin.main.frames().map(one => within('a frame', 1000, one.locator('.domain-expiry table').count()).catch(() => 0)))).some(Boolean), 3000).catch(() => {});
    return list;
  };
  await wait(1200);
  await again();
  const same = await notesOf(joplin);
  for (const title of Object.keys(notes)) assert.equal(same[title].updated_time, notes[title].updated_time, title);

  console.log('# checked again');

  // example.org is renewed after its to-do was ticked off; the owner wrote something under the facts
  await joplin.put(['notes', notes['example.org'].id], { todo_completed: Date.now(), body: `${notes['example.org'].body}Paid by the bakery` });
  world['example.org'] = domain(12 + 365);
  delete world['shop.co.uk'];
  await joplin.plugin.evaluate(() => joplin.settings.setValue('days', 45));
  await again();
  const renewed = await notesOf(joplin);
  assert.equal(renewed['example.org'].todo_completed, 0);
  assert.equal(renewed['example.org'].todo_due, morning(12 + 365 - 45));
  assert.match(renewed['example.org'].body, /Paid by the bakery$/);
  assert.equal(renewed['example.com'].todo_due, morning(155));
  assert.match(renewed['shop.co.uk'].body, /State:\*\* The registry does not know this domain/);
  assert.equal(renewed['shop.co.uk'].todo_due, morning(1));

  console.log('# renewed');

  // The same domain twice, and something that is no domain
  const twice = await add(joplin, 'example.com', 'Add');
  assert.match((await rowsOf(await twice.done()))[0][0], /already in your notes/);
  await press(joplin, 'Close');
  assert.equal(Object.keys(await notesOf(joplin)).length, 5);

  // A plain note joins with the tag and a domain in its title
  const mine = await joplin.post(['notes'], { title: 'xn--mgbh0fb.com, client in Cairo', body: 'Hosting: renew in March', parent_id: joplin.folder.id });
  const [tag] = (await joplin.get(['search'], { query: 'domain-expiry', type: 'tag' })).items;
  await joplin.post(['tags', tag.id, 'notes'], { id: mine.id });
  await again();
  const joined = (await notesOf(joplin))['xn--mgbh0fb.com, client in Cairo'];
  assert.equal(joined.is_todo, 1);
  assert.equal(joined.todo_due, morning(45));
  assert.match(joined.body, /^- \*\*Expires:\*\* .*\n\nHosting: renew in March$/s);

  await joplin.plugin.evaluate(one => joplin.commands.execute('openNote', one), renewed['example.org'].id);
  await wait(1500);
  await tidy(joplin.main);
  await joplin.main.screenshot({ path: path.join(pictures, 'note.png') });

  console.log('# joined');

  // No connection at all
  await joplin.plugin.unroute(/^https:\/\//);
  await joplin.plugin.route(/^https:\/\//, route => route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, body: '' }));
  const before = await notesOf(joplin);
  await command(joplin, 'domainExpiry.check');
  const message = await frameWith(joplin, '.domain-expiry.message');
  assert.match(await message.locator('.message').innerText(), /^No registry could be reached/);
  await whole(message);
  await joplin.main.screenshot({ path: path.join(pictures, 'offline.png') });
  await press(joplin, 'Close');
  assert.deepEqual(await notesOf(joplin), before);
});

await run('arabic', 'ar', async joplin => {
  world['shop.co.uk'] = domain(400);
  world['example.org'] = domain(12);
  const { form, done } = await add(joplin, 'example.com\nexample.org\nمثال.com\nlost.com', 'إضافة');
  assert.equal(await form.locator('form').getAttribute('dir'), 'rtl');
  await whole(form);
  await joplin.main.screenshot({ path: path.join(pictures, 'add-arabic.png') });
  const table = await done();
  assert.equal((await rowsOf(table)).length, 4);
  await whole(table);
  await wait(5500);
  await joplin.main.screenshot({ path: path.join(pictures, 'result-arabic.png') });
  await press(joplin, 'إغلاق');
  assert.ok((await notesOf(joplin))['مثال.com'].todo_due > Date.now());

  console.log('# in Arabic');

  // Many domains: the list scrolls and the button stays where it can be pressed
  const many = Array.from({ length: 40 }, (_, i) => `shop-${i + 1}.com`);
  many.forEach((name, i) => { world[name] = domain(20 + i * 9); });
  const long = await (await add(joplin, many.join('\n'), 'إضافة')).done();
  assert.equal((await rowsOf(long)).length, 40);
  await whole(long);
  await joplin.main.screenshot({ path: path.join(pictures, 'many.png') });
  await press(joplin, 'إغلاق');
  assert.equal(Object.keys(await notesOf(joplin)).length, 44);
});

if (live) {
  await run('live', 'en_GB', async joplin => {
    const { done } = await add(joplin, 'arabyhost.com\narabybot.com\nwikipedia.org\ngov.uk\ndenic.de\nweb.dev\nyoum7.com\nthis-name-is-free-8431.com', 'Add');
    const table = await done();
    await wait(600);
    console.log(`# ${JSON.stringify(await rowsOf(table))}`);
    await joplin.main.screenshot({ path: path.join(pictures, 'live.png') });
    await press(joplin, 'Close');
  }, { real: true });
}

process.exit();
