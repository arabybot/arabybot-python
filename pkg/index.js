// whatsapp-link-guard. MIT. https://arabybot.com/guides/whatsapp-link-captcha
// The number leaves the server only after Turnstile, hCaptcha or Cap has accepted the visitor.
// Works wherever Request, Response and fetch exist: Cloudflare Workers and Pages, Node 18 and later, Deno, Bun.

const SERVICES = {
  turnstile: { url: 'https://challenges.cloudflare.com/turnstile/v0/siteverify', field: 'cf-turnstile-response' },
  hcaptcha: { url: 'https://api.hcaptcha.com/siteverify', field: 'h-captcha-response' },
  cap: { field: 'cap-token' }, // runs on your own server, so its address comes from the option "endpoint"
};

export function chatLink({ phone, text }) {
  const digits = String(phone ?? '').replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/\D/g, '').replace(/^00/, '');
  if (digits.length < 8 || digits.length > 15 || digits[0] === '0') throw new TypeError('phone must be the full international number, for example 201001234567');
  return { number: `+${digits}`, url: `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}` };
}

export function whatsappLinkGuard(options) {
  const { service = 'turnstile', secret, endpoint, hostnames, ip, fetch: send = fetch, timeout = 8000 } = options ?? {};
  const provider = SERVICES[service];
  if (!provider) throw new TypeError(`service must be ${Object.keys(SERVICES).join(' or ')}`);
  if (!secret) throw new TypeError('secret is missing');
  const own = service === 'cap';
  if (own && !/^https?:\/\/[^/]+\/.+/.test(endpoint ?? '')) throw new TypeError('endpoint must be the address of your Cap server with the site key, for example https://cap.example.com/0123456789/');
  if (own && hostnames) throw new TypeError('Cap does not report host names: limit the site key to your site on the Cap server instead');
  const url = own ? `${endpoint.replace(/\/+$/, '')}/siteverify` : provider.url;
  const contacts = options.contacts ?? { default: { phone: options.phone, text: options.text } };
  const links = Object.fromEntries(Object.entries(contacts).map(([name, contact]) => [name, chatLink(contact)]));
  const first = Object.keys(links)[0];

  return async function guard(request) {
    if (request.method !== 'POST') return answer(405, 'method', false, { allow: 'POST' });
    const wantsJson = (request.headers.get('accept') ?? '').includes('application/json');
    const type = request.headers.get('content-type') ?? '';
    let fields = {};
    try {
      fields = type.includes('json') ? await request.json() : Object.fromEntries(await request.formData());
    } catch {}
    const token = fields?.token ?? fields?.[provider.field];
    if (typeof token !== 'string' || !token || token.length > 8192) return answer(400, 'missing-token', wantsJson);
    const contact = fields.contact ?? first;
    if (!Object.hasOwn(links, contact)) return answer(400, 'unknown-contact', wantsJson);

    const visitor = ip?.(request), ask = { secret, response: token, ...(visitor && { remoteip: visitor }) };
    const init = own ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(ask) } : { body: new URLSearchParams(ask) };
    let result;
    try {
      const reply = await send(url, { method: 'POST', ...init, signal: AbortSignal.timeout(timeout) });
      result = await reply.json();
    } catch {
      return answer(502, 'service-unreachable', wantsJson);
    }
    if (result?.success !== true) return answer(403, 'refused', wantsJson);
    if (hostnames && !hostnames.includes(result.hostname)) return answer(403, 'other-site', wantsJson);

    const link = links[contact];
    if (wantsJson) return Response.json(link, { headers: { 'cache-control': 'no-store' } });
    return new Response(null, { status: 303, headers: { location: link.url, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
  };
}

function answer(status, error, asJson, headers = {}) {
  const init = { status, headers: { 'cache-control': 'no-store', ...headers } };
  if (asJson) return Response.json({ error }, init);
  init.headers['content-type'] = 'text/plain; charset=utf-8';
  return new Response(`${error}\n`, init);
}
