import { connect } from 'datocms-plugin-sdk';
import { drawField } from './field.js';
import { drawSettings } from './settings.js';
import { unfinished } from './guard.js';
import { wordsFor } from './words.js';
import '../style.css';

const ID = 'chatLink';

connect({
  manualFieldExtensions(ctx) {
    return [{ id: ID, name: wordsFor(ctx).field, type: 'editor', fieldTypes: ['string'], configurable: { initialHeight: 110 }, initialHeight: 190 }];
  },
  renderFieldExtension: (id, ctx) => drawField(ctx),
  renderManualFieldExtensionConfigScreen: (id, ctx) => drawSettings(ctx),

  /** A record is not saved while one of its numbers is unfinished, so a site never prints a link that goes nowhere. */
  async onBeforeItemUpsert(payload, ctx) {
    const mine = (await ctx.loadFieldsUsingPlugin()).filter(
      ({ attributes: { appearance } }) => appearance.editor === ctx.plugin.id && appearance.field_extension === ID,
    );
    const [first] = await unfinished(payload.data, mine, async id => (await ctx.loadItems([id]))[0]);
    if (!first) return true;
    ctx.alert(wordsFor(ctx).unfinished(first.label));
    if (first.top) ctx.scrollToField(first.path, first.locale);
    return false;
  },
});
