import { request, sleep } from 'directus:api';
let runs = 0;
export default {
  id: 'probe',
  handler: async options => {
    runs++;
    if (options.how === 'json') throw JSON.stringify({ message: 'json string', code: 'X' });
    if (options.how === 'string') throw 'plain string';
    if (options.how === 'object') throw { message: 'object', code: 'X' };
    if (options.how === 'error') throw new Error('an error');
    if (options.how === 'env') return { runs, intl: typeof Intl, norm: 'é'.normalize('NFC').length, url: typeof URL, letters: /^\p{L}+$/u.test('مثال'), fmt: new Date(0).toISOString(), options };
    if (options.how === 'slow') {
      const t = Date.now();
      try {
        const r = await Promise.race([request('https://app.arabybot.com/api/v1/hang'), sleep(2000).then(() => { throw new Error('late'); })]);
        return { r, ms: Date.now() - t };
      } catch (e) { return { late: String(e), ms: Date.now() - t }; }
    }
    try {
      const r = await request('https://app.arabybot.com' + options.path, { method: options.method || 'GET', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer abk_x' }, body: options.body });
      return { r };
    } catch (e) {
      const all = {};
      for (const k of Object.getOwnPropertyNames(e)) all[k] = typeof e[k] === 'string' ? e[k].slice(0, 700) : e[k];
      return { caught: String(e), type: typeof e, isError: e instanceof Error, all };
    }
  },
};
