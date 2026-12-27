export interface Contact {
  /** Full international number, with or without the plus sign: "201001234567". */
  phone: string;
  /** The message that is already written when the chat opens. */
  text?: string;
}

export interface GuardOptions extends Partial<Contact> {
  /** Which service checks the visitor. Default: "turnstile". */
  service?: 'turnstile' | 'hcaptcha' | 'cap';
  /** The secret key of that service. Keep it on the server. */
  secret: string;
  /** Cap only: your server's address with the site key, the same as in the button: "https://cap.example.com/0123456789/". */
  endpoint?: string;
  /** Several numbers, chosen by the field "contact": { sales: {...}, support: {...} }. The first is the default. */
  contacts?: Record<string, Contact>;
  /** Accept only checks solved on these host names. Turnstile and hCaptcha only. */
  hostnames?: string[];
  /** Returns the visitor's address, if you want it sent to the service. Nothing is sent by default. */
  ip?: (request: Request) => string | null | undefined;
  /** Milliseconds to wait for the service. Default: 8000. */
  timeout?: number;
  fetch?: typeof fetch;
}

export function whatsappLinkGuard(options: GuardOptions): (request: Request) => Promise<Response>;
export function chatLink(contact: Contact): { number: string; url: string };
