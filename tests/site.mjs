// Opens both sites as a reader does and the editor as an owner does: node tests/site.mjs <folder for pictures>
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';

const shots = process.argv[2], SITES = { ar: 'http://127.0.0.1:8081', en: 'http://127.0.0.1:8082' };
let failed = 0;
const check = (what, ok, seen = '') => { console.log(ok ? 'ok  ' : 'FAIL', what, ok ? '' : JSON.stringify(seen)); if (!ok) failed++; };
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch();

async function open(lang, path, width = 1366, scheme = 'light') {
  const context = await browser.newContext({ viewport: { width, height: 860 }, reducedMotion: 'reduce', colorScheme: scheme });
  const page = await context.newPage(); page.errors = []; page.outside = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('request', (r) => { if (!r.url().startsWith(SITES[lang]) && !r.url().startsWith('data:') && !r.url().startsWith('blob:') && !r.url().includes('gravatar.com')) page.outside.push(r.url()); });
  const answer = await page.goto(SITES[lang] + path); page.status = answer.status();
  await page.waitForLoadState('networkidle'); await page.evaluate(() => document.fonts.ready);
  return page;
}
const picture = async (page, name, full = true) => {
  if (full) await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
  await page.waitForTimeout(300); await page.screenshot({ path: `${shots}/${name}.jpg`, type: 'jpeg', quality: 82, fullPage: full }); };

for (const lang of ['ar', 'en']) {
  let page = await open(lang, '/');
  const want = lang === 'ar' ? 'rtl' : 'ltr';
  check(`${lang}: the home page answers`, page.status === 200, page.status);
  check(`${lang}: the direction is ${want}`, await page.evaluate(() => document.documentElement.dir || 'ltr') === want);
  check(`${lang}: one open telegram`, await page.locator('.barqiya-fields:visible').count() === 1, await page.locator('.barqiya-fields:visible').count());
  check(`${lang}: six posts`, await page.locator('.barqiya-entry').count() >= 6, await page.locator('.barqiya-entry').count());
  check(`${lang}: one first heading`, await page.locator('h1').count() === 1, await page.locator('h1').allTextContents());
  check(`${lang}: nothing comes from another server`, page.outside.length === 0, page.outside);
  check(`${lang}: no script errors`, page.errors.length === 0, page.errors);
  const edges = await page.evaluate(() => { const a = document.querySelector('.is-open .wp-block-post-title a'), h = a.parentElement, b = h.getBoundingClientRect(), s = getComputedStyle(h), rtl = s.direction === 'rtl', at = rtl ? b.right - parseFloat(s.paddingRight) : b.left + parseFloat(s.paddingLeft); return [...a.getClientRects()].map((r) => Math.round((rtl ? r.right : r.left) - at)); });
  check(`${lang}: every strip of the title starts at the edge`, edges.length && !edges.some(Boolean), edges);
  const fonts = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')));
  check(`${lang}: the typefaces load`, fonts.includes('Kawkab Mono') && fonts.includes('IBM Plex Sans Arabic'), fonts);
  console.log('     fields', await page.locator('.barqiya-fields:visible').first().innerText());
  await picture(page, `${lang}-home`);
  for (const [path, name] of [['/price/', 'post'], ['/morse/', 'table'], ['/habits/', 'list'], ['/last/', 'plain'], ['/first/', 'comment'], ['/shop/', 'shop'], ['/about/', 'about'], ['/category/topic-0/', 'archive'], ['/page/2/', 'second'], ['/?s=1844', 'search'], ['/?s=zzzz', 'nothing'], ['/no-such-page/', 'missing']]) {
    page = await open(lang, path);
    check(`${lang} ${name}: answers`, page.status === (name === 'missing' ? 404 : 200), page.status);
    if (name !== 'shop') check(`${lang} ${name}: one first heading`, await page.locator('h1').count() === (name === 'second' ? 1 : 1), await page.locator('h1').allTextContents());
    check(`${lang} ${name}: no errors on the page`, page.errors.length === 0 && !(await page.content()).match(/<b>(Warning|Notice|Deprecated|Fatal error)<\/b>/), page.errors);
    await picture(page, `${lang}-${name}`); await page.context().close();
  }
  for (const width of [320, 390, 600, 768, 1024, 1920]) for (const path of ['/', '/price/', '/morse/', '/shop/', '/no-such-page/']) {
    page = await open(lang, path, width);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const out = wide > 0 ? await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 0.1 || r.left < -0.1); }).slice(0, 5).map((e) => e.className || e.tagName)) : [];
    check(`${lang} ${path} fits ${width}`, wide <= 0, [wide, out]);
    if (width === 390) await picture(page, `${lang}-phone-${path === '/' ? 'home' : path.replace(/\W/g, '')}`);
    await page.context().close();
  }
  // The menu on a phone
  page = await open(lang, '/', 390);
  await page.locator('.wp-block-navigation__responsive-container-open').click(); await page.waitForTimeout(400);
  check(`${lang}: the menu opens on a phone`, await page.locator('.wp-block-navigation__responsive-container.is-menu-open a:visible').count() >= 2);
  await picture(page, `${lang}-phone-menu`, false);
  // The search opens from its icon
  for (const width of [390, 1366]) {
    page = await open(lang, '/', width);
    const top = await page.locator('main').evaluate((e) => e.getBoundingClientRect().top);
    await page.locator('.barqiya-top .wp-block-search__button').click(); await page.waitForTimeout(500);
    check(`${lang}: the search opens at ${width}`, await page.locator('.barqiya-top .wp-block-search__input').evaluate((e) => e.getBoundingClientRect().width > 100 && document.activeElement === e));
    check(`${lang}: the open search fits ${width}`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    check(`${lang}: the open search keeps the page in place at ${width}`, Math.abs(await page.locator('main').evaluate((e) => e.getBoundingClientRect().top) - top) < 2);
    await picture(page, `${lang}-search-open-${width}`, false);
  }
  // The first key press shows the way past the head
  page = await open(lang, '/price/');
  await page.keyboard.press('Tab');
  check(`${lang}: the first stop of the keyboard is the skip link`, await page.evaluate(() => document.activeElement.className).then((c) => c.includes('skip-link')), await page.evaluate(() => document.activeElement.outerHTML.slice(0, 200)));
}

// Every template, part and pattern has to be valid for the editor
for (const lang of ['ar', 'en']) {
  const page = await open(lang, '/wp-login.php');
  await page.fill('#user_login', 'demo'); await page.fill('#user_pass', process.env.DEMO_PASSWORD); await Promise.all([page.waitForURL('**/wp-admin/**', { timeout: 90000 }), page.click('#wp-submit')]);
  await page.goto(SITES[lang] + '/wp-admin/post-new.php?post_type=page', { timeout: 90000 });
  await page.waitForFunction(() => window.wp && wp.blocks && wp.blocks.getBlockTypes().length > 60, null, { timeout: 90000 });
  const result = await page.evaluate(async () => {
    const get = (path) => wp.apiFetch({ path });
    const all = [];
    for (const kind of ['templates', 'template-parts']) for (const t of await get(`/wp/v2/${kind}?context=edit&per_page=100`)) if (t.theme === 'barqiya') all.push([kind + ' ' + t.slug, t.content.raw]);
    for (const p of await get('/wp/v2/block-patterns/patterns')) if (p.name.startsWith('barqiya/')) all.push(['pattern ' + p.name, p.content]);
    const wrong = [];
    const walk = (list, where) => list.forEach((b) => { if (!b.isValid || b.name === 'core/missing' || b.name === 'core/freeform') wrong.push([where, b.name, (b.originalContent || '').slice(0, 300), (b.validationIssues || []).map((i) => JSON.stringify(i.args).slice(0, 400)).slice(0, 2)]); walk(b.innerBlocks, where); });
    for (const [where, content] of all) walk(wp.blocks.parse(content), where);
    return { count: all.length, wrong };
  });
  check(`${lang}: ${result.count} templates and patterns are valid in the editor`, result.count > 20 && result.wrong.length === 0, result.wrong);
  if (lang === 'ar') {
    const patterns = await page.evaluate(async () => (await wp.apiFetch({ path: '/wp/v2/block-patterns/patterns' })).filter((p) => p.name.startsWith('barqiya/')).map((p) => p.title));
    check('ar: the names of the patterns are translated', patterns.includes('التواصل على واتساب'), patterns);
  }
  await page.goto(SITES[lang] + '/wp-admin/site-editor.php?p=%2Fwp_template%2Fbarqiya%2F%2Fhome&canvas=edit'); await page.waitForTimeout(9000);
  await page.screenshot({ path: `${shots}/${lang}-editor.jpg`, type: 'jpeg', quality: 80 });
}
// The picture of the theme
const cover = await browser.newPage({ viewport: { width: 1200, height: 900 }, reducedMotion: 'reduce' });
await cover.goto(SITES.ar); await cover.waitForLoadState('networkidle'); await cover.evaluate(() => document.fonts.ready); await cover.screenshot({ path: `${shots}/screenshot.png` });
// Every colour set, as the editor would put it on the page
for (const lang of ['ar', 'en']) {
  await cover.goto(SITES[lang]); await cover.waitForLoadState('networkidle'); await cover.evaluate(() => document.fonts.ready);
  await cover.screenshot({ path: `${shots}/${lang}-set-green.png` });
  for (const file of readdirSync('styles')) {
    const colours = JSON.parse(readFileSync(`styles/${file}`, 'utf8')).settings.color.palette.map((c) => `--wp--preset--color--${c.slug}:${c.color}`).join(';');
    await cover.addStyleTag({ content: `:root:root{${colours}}` }); await cover.screenshot({ path: `${shots}/${lang}-set-${file.replace('.json', '')}.png` });
  }
}
await browser.close();
console.log(failed ? `${failed} FAILED` : 'All good');
process.exit(failed ? 1 : 0);
