import { refusal, send } from './arabybot.js';
import { fail } from './fail.js';
import { phone, rows, text } from './values.js';

export default {
  id: 'arabybot-whatsapp-message',

  /** Gives { status, id, message_id, to, duplicate }. A message that did not go takes the flow's failure path, with { message, code }. */
  handler: async options => {
    const key = text(options.key);
    if (!key) fail('NO_KEY', 'The send key is empty. If it comes from {{ $env.… }}, add the variable to FLOWS_ENV_ALLOW_LIST and restart Directus.');

    const to = phone(options.to);
    if (!to) fail('BAD_PHONE', text(options.to) ? 'The WhatsApp number has no country code, or is not a phone number. Write it like +201001234567.' : 'There is no WhatsApp number: the value from the flow is empty.');

    const message = { to };
    if (text(options.from)) message.from = phone(options.from) ?? fail('BAD_PHONE', '"Send from" is not a phone number with a country code. Leave it empty to send from the default number.');

    const reference = text(options.reference);
    if (reference.length > 100) fail('BAD_REFERENCE', 'The reference is longer than 100 characters.');
    // The same reference never sends twice, so "order-undefined" would stop every message after the first.
    if (/(?<![\p{L}\p{N}])(?:undefined|null)(?![\p{L}\p{N}])/u.test(reference)) fail('BAD_REFERENCE', 'A value in the reference is empty. Without it, every message would have the same reference and only the first would go.');
    if (reference) message.reference = reference;

    const kind = options.kind === 'text' ? 'text' : 'template';
    if (kind === 'text') {
      message.text = text(options.text);
      if (!message.text) fail('NO_TEXT', 'The text is empty.');
      if (message.text.length > 4096) fail('TEXT_TOO_LONG', `The text has ${message.text.length} characters, and WhatsApp takes up to 4,096.`);
    } else {
      message.template = text(options.template);
      if (!message.template) fail('NO_TEMPLATE', 'The name of the template is empty.');
      if (text(options.template_language)) message.language = text(options.template_language);
      message.variables = filled(options.variables, 'Variable');
      if (text(options.header)) message.header = text(options.header);
      const buttons = filled(options.buttons, 'Button value');
      if (buttons.length) message.buttons = buttons;
    }

    const answer = await send(kind, key, message);
    if (answer.status !== 200) await refusal(kind, key, message, answer);
    const { status, id, message_id, duplicate } = answer.data;
    return { status, id, message_id, to, duplicate: duplicate === true };
  },
};

function filled(list, name) {
  const values = rows(list);
  const empty = values.indexOf('');
  if (empty !== -1) fail('EMPTY_VALUE', `${name} ${empty + 1} is empty: the flow has no value there, and WhatsApp refuses a template with an empty one.`);
  return values;
}
