import { whatsappLinkGuard } from 'whatsapp-link-guard';

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/whatsapp') return new Response('Not found', { status: 404 });
    return whatsappLinkGuard({
      secret: env.TURNSTILE_SECRET,
      phone: env.WHATSAPP_NUMBER,
      text: 'Hello, I have a question about an order',
      ip: (r) => r.headers.get('cf-connecting-ip'),
    })(request);
  },
};
