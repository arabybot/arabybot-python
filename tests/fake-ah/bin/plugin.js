import { certificate } from './certificate.js';
import { Deck } from './deck.js';
import { key, strip } from './draw.js';
import { ascii, clean, list } from './names.js';
import { Registries } from './registry.js';

const ID = 'com.arabyhost.domain-expiry-watch';
const DOMAIN = `${ID}.domain-end-date`, SITE = `${ID}.certificate-end-date`, LIST = `${ID}.domain-list`;
const HOUR = 3600000;
const WAIT = { state: 'wait', ends: 0 };
const EMPTY = { state: 'empty', ends: 0 };

const registries = new Registries();
const asking = new Map();

// What was heard last, so that every key has its date again right after a start: { "domain example.com": { state, ends, registrar, at } }
const known = name => deck.memory[name];
const old = (kind, answer) => {
  if (!answer) return true;
  const hours = answer.state === 'silent' || answer.missed ? 0.5 : kind === 'domain' ? 12 : 6;
  return Date.now() - answer.at > hours * HOUR;
};

/** Asks again when the last answer is old, or when now is true; then draws. */
async function look(kind, name, now = false) {
  await deck.loaded;
  const id = `${kind} ${name}`, before = known(id);
  if (!name || !(now ? Date.now() - (before?.at ?? 0) > 20000 : old(kind, before))) return before;
  if (!asking.has(id)) {
    asking.set(id, (kind === 'domain' ? registries.read(ascii(name)) : certificate(ascii(name))).then(answer => {
      // Nobody answered: the date from before still holds, and in half an hour it is asked again.
      const kept = answer.state === 'silent' && before && before.state !== 'silent' ? { ...before, missed: true } : answer;
      const memory = { ...deck.memory, [id]: { ...kept, at: Date.now() } };
      for (const one of Object.keys(memory)) if (Date.now() - memory[one].at > 40 * 24 * HOUR) delete memory[one];
      deck.keep(memory);
      return kept;
    }).finally(() => { asking.delete(id); drawAll(); }));
  }
  return asking.get(id);
}

// Somebody is typing: ask when the name has stood still for a moment, not about every half of it.
const typing = new Map();
const later = (place, go) => { clearTimeout(typing.get(place.context)); typing.set(place.context, setTimeout(() => { typing.delete(place.context); go(); }, 1200)); };

const days = (place, usual) => { const set = Number(place.settings.warn ?? usual); return Number.isFinite(set) ? set : usual; };

const single = (kind, usual) => {
  const name = place => clean(place.settings.name);
  const draw = place => { if (!place.multi) place.picture(key(kind, name(place), name(place) ? known(`${kind} ${name(place)}`) ?? WAIT : EMPTY, { warn: days(place, usual) })); };
  return {
    draw,
    names: place => [name(place)],
    show(place) { draw(place); look(kind, name(place)); },
    change(place) { draw(place); later(place, () => look(kind, name(place))); },
    async press(place) {
      if (!name(place)) return place.alert();
      if (place.settings.press === 'site') return deck.open(`https://${ascii(name(place))}/`);
      const answer = await look(kind, name(place), true);
      if (answer?.state === 'silent' || answer?.missed) { deck.log(`No answer about ${name(place)}`); place.alert(); } else place.done();
    },
  };
};

// The list remembers which domain it shows by its name, so that a new order does not make it jump.
const shown = new Map();
function domains(place) {
  const names = list(place.settings.names).slice(0, 50);
  if (place.settings.order === 'mine') return names;
  const rank = name => { const answer = known(`domain ${name}`); return !answer ? 9e15 : ['expired', 'hold', 'redemption', 'deleted'].includes(answer.state) ? 0 : answer.ends || 8e15; };
  return names.map((name, i) => [name, rank(name), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([name]) => name);
}
const current = place => { const names = domains(place), at = Math.max(0, names.indexOf(shown.get(place.context))); return { names, at, name: names[at] ?? '' }; };
const listed = {
  draw(place) {
    if (place.multi) return;
    const { names, at, name } = current(place), answer = name ? known(`domain ${name}`) ?? WAIT : EMPTY, more = { warn: days(place, 30) };
    if (place.dial) place.strip({ picture: `data:image/svg+xml;base64,${Buffer.from(strip(name, answer, { ...more, at: at + 1, all: names.length })).toString('base64')}` });
    else place.picture(key('domain', name, answer, { ...more, place: names.length > 1 ? `${at + 1}/${names.length}` : '' }));
  },
  names: place => list(place.settings.names).slice(0, 50),
  show(place) { this.draw(place); this.names(place).forEach(name => look('domain', name)); },
  change(place) { this.draw(place); later(place, () => this.names(place).forEach(name => look('domain', name))); },
  hide(place) { shown.delete(place.context); },
  turn(place, ticks) {
    const { names, at } = current(place);
    if (!names.length) return;
    shown.set(place.context, names[(((at + ticks) % names.length) + names.length) % names.length]);
    this.draw(place);
  },
  async press(place) {
    const { name } = current(place);
    if (!name) return place.alert();
    if (!place.dial) return this.turn(place, 1);
    const answer = await look('domain', name, true);
    if (answer?.state === 'silent' || answer?.missed) { deck.log(`No answer about ${name}`); place.alert(); }
  },
  tap(place) { const { name } = current(place); if (name) deck.open(`https://${ascii(name)}/`); },
};

const actions = { [DOMAIN]: single('domain', 30), [SITE]: single('certificate', 14), [LIST]: listed };
const drawAll = () => { for (const place of deck.places.values()) actions[place.action].draw(place); };
const deck = new Deck(actions);
const round = () => { for (const place of deck.places.values()) { const kind = place.action === SITE ? 'certificate' : 'domain'; actions[place.action].draw(place); actions[place.action].names(place).forEach(name => look(kind, name)); } };
deck.onmemory = drawAll;
deck.onwake = () => setTimeout(round, 5000); // the network needs a moment
setInterval(round, 10 * 60000).unref();
