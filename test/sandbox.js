// Stands in for the "directus:api" module of Directus's sandbox, and for ArabyBot.
import { registerHooks } from 'node:module';

export const calls = [];
export const net = { answer: () => 500 };

globalThis.__sandbox = {
  // As Directus does: a status outside 2xx becomes an error that carries only its text.
  request: async (url, options) => {
    calls.push({ url, ...options });
    const answer = await net.answer(url, options);
    if (typeof answer === 'number') throw new Error(answer ? `Request failed with status code ${answer}` : 'connect ECONNREFUSED');
    return { status: 200, statusText: 'OK', headers: {}, data: answer };
  },
  sleep: () => new Promise(() => {}),
};

registerHooks({
  resolve: (name, context, next) =>
    name === 'directus:api' ? { url: 'data:text/javascript,export const request = (...all) => globalThis.__sandbox.request(...all), sleep = ms => globalThis.__sandbox.sleep(ms);', shortCircuit: true } : next(name, context),
});
