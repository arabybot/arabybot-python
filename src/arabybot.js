import { request, sleep } from 'directus:api';
import { fail } from './fail.js';

const API = 'https://app.arabybot.com/api/v1/';
const PATIENCE = 30_000;

/** Hands one message to ArabyBot. Gives { status, data }; status is 0 when there was no answer. */
export const send = (kind, key, message) => call('POST', `messages/${kind}`, key, message);

async function call(method, path, key, body) {
  try {
    const answer = await Promise.race([
      request(API + path, {
        method,
        headers: { Accept: 'application/json', Authorization: `Bearer ${key}`, 'User-Agent': 'directus-extension-whatsapp-message', ...(body ? { 'Content-Type': 'application/json' } : {}) },
        ...(body ? { body } : {}),
      }),
      sleep(PATIENCE).then(() => { throw new Error('No answer in time'); }),
    ]);
    const data = typeof answer.data === 'string' ? JSON.parse(answer.data) : answer.data;
    return data?.success ? { status: 200, data } : { status: 0 };
  } catch (error) {
    // The sandbox turns every status outside 2xx into an error and hands over only its text, without ArabyBot's answer.
    return { status: Number(/status code (\d{3})/.exec(error?.message)?.[1] ?? 0) };
  }
}

const WHY = {
  401: 'ArabyBot does not know this send key. It may be mistyped or revoked: create one in ArabyBot under Developer tools. It starts with abk_.',
  402: 'The ArabyBot subscription has ended, or the plan\'s messages for this month are used up.',
  403: 'The plan of this ArabyBot account does not include Developer tools.',
  409: 'The person turned marketing messages off in WhatsApp, or "Send from" is not a number of this ArabyBot account.',
  429: 'Too many requests with this key in one minute. Run the flow again in a minute.',
};
const AGAIN = 'ArabyBot could not take the message right now. Run the flow again in a minute.';
const SILENCE = 'ArabyBot did not answer, so the message may or may not have gone. With a reference in the options, running the flow again never sends it twice.';

/** Says why ArabyBot refused. For a template it asks for the account's list, since that is where most refusals come from. */
export async function refusal(kind, key, message, { status }) {
  if (kind === 'template' && [404, 409, 422].includes(status)) await checkTemplate(key, message, status);
  const why = WHY[status]
    ?? (status === 0 ? SILENCE
      : status >= 500 ? AGAIN
      : status === 422 && kind === 'text' ? 'WhatsApp refused the text. It takes a free text only within 24 hours of the person\'s last message to you; after that, send a template. Check the number too.'
      : status === 422 ? 'WhatsApp refused the message. Check that the number is on WhatsApp and that the values fit the template.'
      : `ArabyBot refused the message (HTTP ${status}).`);
  fail(status ? `HTTP_${status}` : 'NO_ANSWER', why, { http_status: status || null });
}

async function checkTemplate(key, { from, template, language, variables, header }, http_status) {
  const { status, data } = await call('GET', `templates${from ? `?from=${from}` : ''}`, key);
  if (status === 409) fail('NO_NUMBER', from ? '"Send from" is not a number of this ArabyBot account.' : 'No WhatsApp number is connected to this ArabyBot account.', { http_status });
  if (!Array.isArray(data?.templates)) return;

  const all = data.templates;
  const named = all.filter(one => one?.name === template);
  const found = named.find(one => one.language === language) ?? (language ? undefined : named[0]);
  if (!found) {
    const others = named.length ? `It exists in: ${named.map(one => one.language).join(', ')}.` : `Approved ones: ${names(all)}.`;
    fail('TEMPLATE_NOT_FOUND', `There is no template "${template}"${language ? ` in the language "${language}"` : ''} on this number. ${others}`, { http_status });
  }
  if (found.status !== 'APPROVED') fail('TEMPLATE_NOT_APPROVED', `Meta has not approved the template "${template}": its state is ${found.status}.`, { http_status });
  const wanted = found.example?.variables;
  if (Array.isArray(wanted) && wanted.length !== variables.length) fail('BAD_VALUES', `The template "${template}" has ${wanted.length} variable(s), and the options give ${variables.length}. Its text: ${found.body}`, { http_status });
  if (found.example?.header && !header) fail('BAD_VALUES', `The template "${template}" needs a header value.`, { http_status });
}

function names(templates) {
  const approved = [...new Set(templates.filter(one => one?.status === 'APPROVED').map(one => one.name))];
  return approved.length ? approved.slice(0, 15).join(', ') + (approved.length > 15 ? ', …' : '') : 'none';
}
