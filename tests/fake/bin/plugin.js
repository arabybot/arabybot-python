import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { read, words, known } from './amount.js';
import { clean } from './clean.js';
import { clipboard, Refused } from './clipboard.js';
import { Deck } from './deck.js';
import { calendar } from './draw.js';
import { today, write } from './hijri.js';
import { fix } from './keyboard.js';

const ID = 'com.arabybot.arabic-text-keys';
const Franco = createRequire(import.meta.url)('./franco.cjs');

/** Franco to Arabic, with the word list read at the first press. */
function franco(text) {
  if (!/[a-z]/i.test(text)) return null;
  if (!Franco.ready()) Franco.load(readFileSync(new URL('./words.txt', import.meta.url), 'utf8').trimEnd());
  return Franco.convert(text);
}

function amount(text, { money = 'EGP', frame = true, keep = false }) {
  const found = read(text);
  if (!found) return null;
  const said = words({ ...found, money: found.money ?? (known.includes(money) ? money : null) }, frame);
  return keep ? `${text.trim()} (${said})` : said;
}

/**
 * A key that changes a text. By default it takes the selected text and puts the new one in its place;
 * set to "copied" it changes what is on the clipboard and leaves the rest to the person.
 */
const change = tool => ({
  show() { clipboard.warm(); },
  async press(place) {
    let own = place.settings.work !== 'copied', text;
    try {
      text = await (own ? clipboard.copy() : clipboard.get());
    } catch (wrong) {
      if (!(wrong instanceof Refused)) throw wrong;
      if (wrong.why === 'nothing') return refuse(place, 'No text was selected.');
      // The Mac has not allowed the presses yet. The copied text still works.
      place.tell({ help: 'mac' });
      deck.log(wrong);
      own = false;
      text = await clipboard.get();
    }
    if (!text?.trim()) return refuse(place, 'There was no text.');
    const made = tool(text, place.settings);
    if (made === null) return refuse(place, 'This text has nothing for this key to change.');
    await (own ? clipboard.paste(made) : clipboard.set(made));
    place.done();
  },
});

function refuse(place, why) {
  deck.log(why);
  place.alert();
}

const DATE = `${ID}.hijri-date`;
const show = place => { if (!place.multi) place.picture(calendar(today(place.settings.move).hijri, place.settings.digits)); };
const date = {
  show(place) { clipboard.warm(); show(place); },
  change: show,
  async press(place) {
    const text = write(today(place.settings.move), place.settings);
    if (place.settings.after === 'copy') await clipboard.set(text);
    else {
      try {
        await clipboard.paste(text);
      } catch (wrong) {
        if (!(wrong instanceof Refused)) throw wrong;
        place.tell({ help: 'mac' });
        deck.log(wrong);
      }
    }
    place.done();
  },
};

const deck = new Deck({
  [`${ID}.fix-keyboard-layout`]: change((text, set) => fix(text, set)),
  [`${ID}.franco-to-arabic`]: change(franco),
  [`${ID}.amount-in-words`]: change(amount),
  [`${ID}.clean-arabic-text`]: change((text, set) => { const out = clean(text, set); return out === text ? null : out; }),
  [DATE]: date,
});
deck.onwake = () => deck.all(DATE).forEach(show);
// The day changes at midnight. The same picture is not sent twice, so looking every half minute costs nothing.
setInterval(deck.onwake, 30000).unref();
