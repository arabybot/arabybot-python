import { createHash, randomUUID } from 'node:crypto';
import { tool } from 'ai';
import { z } from 'zod';
import { ArabyBot } from '@arabybot/sdk';

const PHONE_API = 'https://arabybot.com/api/v1/phone';
const FRESH = 5 * 60_000;

/** +966 50 123 4567, 00966501234567 → 966501234567 */
const digits = value => String(value ?? '').replace(/\D/g, '').replace(/^00/, '');

const refuse = (code, message) => Object.assign(new Error(message), { code });

/** The model reads what a tool returns, so a refusal goes back to it as an answer instead of ending the run. */
const make = (description, inputSchema, run) => tool({
  description,
  inputSchema,
  execute: async (input, options) => {
    try {
      return await run(input ?? {}, options);
    } catch (error) {
      return { error: error?.message || 'The tool did not get an answer.', ...(error?.code ? { code: error.code } : {}) };
    }
  },
});

/**
 * One reference per tool call and content. A run that starts again after a lost answer sends the same reference,
 * and ArabyBot returns the first message instead of sending a second one.
 */
const reference = (options, ...parts) =>
  `ai-${createHash('sha256').update(JSON.stringify([options?.toolCallId ?? randomUUID(), ...parts])).digest('hex').slice(0, 40)}`;

const sent = message => ({ id: message.id, to: message.to, status: message.status, ...(message.duplicate ? { duplicate: true } : {}) });

/** WhatsApp tools for the AI SDK, over the official WhatsApp Business API. */
export function arabyBotTools({ key, recipients, templates, texts = true, from, client } = {}) {
  if (recipients !== 'any' && typeof recipients !== 'function' && !Array.isArray(recipients)) {
    throw new TypeError('recipients says who the agent may write to: a list of phone numbers, a function that answers true or false for a number, or "any".');
  }
  if (templates !== undefined && !Array.isArray(templates)) throw new TypeError('templates is a list of template names.');
  const api = (client ?? new ArabyBot(key ? { sendKey: key } : {})).whatsapp;
  const names = templates && new Set(templates);
  const numbers = Array.isArray(recipients) ? new Set(recipients.map(digits)) : null;
  const may = recipients === 'any' ? () => true : numbers ? number => numbers.has(number) : recipients;
  const sender = from ? { from } : {};
  let read = null;

  /** The approved templates this agent may use. Kept for five minutes, so a run of messages asks once. */
  async function approved(fresh) {
    if (fresh || !read || Date.now() - read.at > FRESH) {
      const { templates: all } = await api.templates({ from });
      read = {
        at: Date.now(),
        list: all
          .filter(t => String(t.status).toUpperCase() === 'APPROVED' && (!names || names.has(t.name)))
          .map(({ name, language, category, body }) => ({ name, language, category, body })),
      };
    }
    return read.list;
  }

  /** Models invent template names and skip variables. The refusal hands them the real list, so the next try is right. */
  async function fits(name, language, variables = []) {
    const list = await approved();
    const found = list.filter(t => t.name === name && (!language || t.language === language));
    if (!found.length) {
      throw refuse('no_such_template', `There is no template "${name}"${language ? ` in "${language}"` : ''} for this agent. The templates are: ${JSON.stringify(list)}`);
    }
    const wanted = body => new Set(String(body ?? '').match(/\{\{[^{}]+\}\}/g)).size;
    if (!found.some(t => wanted(t.body) === variables.length)) {
      throw refuse('variables_do_not_fit', `"${name}" needs ${wanted(found[0].body)} variables and got ${variables.length}. Its text: ${found[0].body}`);
    }
  }

  async function allowed(value) {
    const number = digits(value);
    if (number.length < 8 || number.length > 15) throw refuse('invalid_number', `"${String(value).slice(0, 40)}" is not a phone number with its country code.`);
    if (!(await may(number))) throw refuse('recipient_not_allowed', 'This agent may not write to that number.');
    return number;
  }

  const to = z.string().describe('The phone number with its country code, such as 966501234567');
  return {
    whatsappTemplates: make('List the approved WhatsApp templates this business can send, with their text. {{1}}, {{2}} are the variables to fill.',
      z.object({}),
      async () => ({ templates: await approved(true) })),
    sendWhatsappTemplate: make('Send an approved WhatsApp template to a customer. Use it to write first, or when the customer has not written for more than 24 hours.',
      z.object({
        to,
        template: z.string().describe('The template\'s name, from whatsappTemplates'),
        language: z.string().optional().describe('The template\'s language, such as ar or en'),
        variables: z.array(z.string()).optional().describe('The values of {{1}}, {{2}} and so on, in order'),
      }),
      async ({ to: phone, template, language, variables }, options) => {
        const number = await allowed(phone);
        await fits(template, language, variables);
        return sent(await api.sendTemplate({
          to: number, template, ...(language ? { language } : {}), ...(variables?.length ? { variables } : {}), ...sender,
          reference: reference(options, number, template, language, variables),
        }));
      }),
    ...(texts ? {
      sendWhatsappText: make('Send a free text on WhatsApp. It only works within 24 hours of the customer\'s last message; after that, send a template.',
        z.object({ to, text: z.string().min(1).max(4096).describe('The message, in the customer\'s language') }),
        async ({ to: phone, text }, options) => {
          const number = await allowed(phone);
          return sent(await api.sendText({ to: number, text, ...sender, reference: reference(options, number, text) }));
        }),
    } : {}),
    whatsappMessageStatus: make('Read whether a sent WhatsApp message was delivered, read or failed.',
      z.object({ id: z.number().int().describe('The id the sending tool gave') }),
      async ({ id }) => {
        const { to: phone, status, updated_at, error } = await api.message(id);
        return { id, to: phone, status, updated_at, ...(error ? { error } : {}) };
      }),
    readPhoneNumber: phoneTool(),
  };
}

/** Reads a phone number the way people type it. Needs no key. */
export const phoneTool = () =>
  make('Turn a phone number as a person typed it into its international form, and tell its country and whether it is a mobile. Arab countries\' local forms are understood when the country is given.',
    z.object({ number: z.string().describe('The number as it was typed'), country: z.string().optional().describe('Two letters, such as EG or SA, when the number has no country code') }),
    async ({ number, country }, options) => {
      const query = new URLSearchParams({ number: String(number).slice(0, 40), ...(country ? { country } : {}) });
      const signals = [AbortSignal.timeout(15_000), ...(options?.abortSignal ? [options.abortSignal] : [])];
      const response = await fetch(`${PHONE_API}?${query}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.any(signals) });
      const answer = await response.json().catch(() => null);
      if (!answer || typeof answer.valid !== 'boolean') throw refuse('no_answer', answer?.message ?? 'The number could not be read now. Try again.');
      if (!answer.valid) return { valid: false, ...(answer.reason ? { reason: answer.reason } : {}) };
      return { valid: true, type: answer.type, country: answer.country?.name, e164: answer.e164, international: answer.international };
    });
