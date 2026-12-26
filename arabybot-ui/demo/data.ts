import type { ChatMessage } from "@/components/ui/chat-thread"
import type { WhatsAppTemplate } from "@/lib/whatsapp-template"

export type PanelLang = "en" | "fr" | "ar"

// Fixed, so that the page is the same on the server and in the browser.
export const NOW = "2026-12-26T14:50:00Z"
const at = (time: string, day = 26) => `2026-12-${day}T${time}:00Z`

export const THREADS: Record<PanelLang, ChatMessage[]> = {
  en: [
    { id: "1", kind: "in", author: "Salma", at: at("18:12", 25), text: "Hi, is the *grey* one still there in size 40?" },
    { id: "2", kind: "out", bot: true, author: "Shop", status: "read", at: at("18:12", 25), text: "Yes, two pairs left. Shall I keep one for you until tomorrow?" },
    { id: "3", kind: "in", author: "Salma", at: at("14:31"), text: "نعم من فضلك، ورقمي +20 100 123 4567", quote: { author: "Shop", text: "Yes, two pairs left. Shall I keep one for you until tomorrow?" } },
    { id: "4", kind: "note", author: "Omar", at: at("14:33"), text: "Paid before, no need for a deposit." },
    { id: "5", kind: "out", author: "Omar", status: "delivered", at: at("14:35"), text: "Done. Order 1024-88 is waiting for you." },
    { id: "6", kind: "out", author: "Omar", status: "delivered", at: at("14:36"), text: "Pay here: https://shop.example/pay/1024-88" },
  ],
  fr: [
    { id: "1", kind: "in", author: "Salma", at: at("18:12", 25), text: "Bonjour, la paire *grise* existe encore en 40 ?" },
    { id: "2", kind: "out", bot: true, author: "Boutique", status: "read", at: at("18:12", 25), text: "Oui, il en reste deux. Je vous en garde une jusqu’à demain ?" },
    { id: "3", kind: "in", author: "Salma", at: at("14:31"), text: "نعم من فضلك، ورقمي +20 100 123 4567", quote: { author: "Boutique", text: "Oui, il en reste deux. Je vous en garde une jusqu’à demain ?" } },
    { id: "4", kind: "note", author: "Omar", at: at("14:33"), text: "Déjà cliente, pas besoin d’acompte." },
    { id: "5", kind: "out", author: "Omar", status: "delivered", at: at("14:35"), text: "C’est fait. La commande 1024-88 vous attend." },
    { id: "6", kind: "out", author: "Omar", status: "delivered", at: at("14:36"), text: "Pour payer : https://shop.example/pay/1024-88" },
  ],
  ar: [
    { id: "1", kind: "in", author: "سلمى", at: at("18:12", 25), text: "أهلًا، هل *الرمادي* ما زال متاحًا بمقاس 40؟" },
    { id: "2", kind: "out", bot: true, author: "المتجر", status: "read", at: at("18:12", 25), text: "نعم، بقي زوجان. هل أحجز لك واحدًا حتى الغد؟" },
    { id: "3", kind: "in", author: "سلمى", at: at("14:31"), text: "Yes please, my number is +20 100 123 4567", quote: { author: "المتجر", text: "نعم، بقي زوجان. هل أحجز لك واحدًا حتى الغد؟" } },
    { id: "4", kind: "note", author: "عمر", at: at("14:33"), text: "اشترت من قبل، لا داعي لعربون." },
    { id: "5", kind: "out", author: "عمر", status: "delivered", at: at("14:35"), text: "تم. الطلب 1024-88 في انتظارك، ولأي سؤال: +20 100 000 0000 (واتساب)." },
    { id: "6", kind: "out", author: "عمر", status: "delivered", at: at("14:36"), text: "للدفع: https://shop.example/pay/1024-88" },
  ],
}

export const TEMPLATES: Record<PanelLang, WhatsAppTemplate> = {
  en: {
    name: "order_ready",
    language: "en",
    category: "UTILITY",
    components: [
      { type: "HEADER", format: "TEXT", text: "Order {{1}} is ready", example: { header_text: ["1024-88"] } },
      { type: "BODY", text: "Hello {{1}}, your order is packed.\nCollect it from *{{2}}* before {{3}}. Bring this message with you.", example: { body_text: [["Salma", "Maadi, Road 9", "8 pm"]] } },
      { type: "FOOTER", text: "Reply STOP to get no more updates" },
      { type: "BUTTONS", buttons: [
        { type: "QUICK_REPLY", text: "I am on my way" },
        { type: "QUICK_REPLY", text: "Another day" },
        { type: "URL", text: "Show on the map", url: "https://shop.example/map" },
      ] },
    ],
  },
  fr: {
    name: "commande_prete",
    language: "fr",
    category: "UTILITY",
    components: [
      { type: "HEADER", format: "TEXT", text: "La commande {{1}} est prête", example: { header_text: ["1024-88"] } },
      { type: "BODY", text: "Bonjour {{1}}, votre commande est emballée.\nRetirez-la à *{{2}}* avant {{3}}. Apportez ce message.", example: { body_text: [["Salma", "Maadi, rue 9", "20 h"]] } },
      { type: "FOOTER", text: "Répondez STOP pour ne plus en recevoir" },
      { type: "BUTTONS", buttons: [
        { type: "QUICK_REPLY", text: "J’arrive" },
        { type: "QUICK_REPLY", text: "Un autre jour" },
        { type: "URL", text: "Voir sur la carte", url: "https://shop.example/map" },
      ] },
    ],
  },
  ar: {
    name: "order_ready",
    language: "ar",
    category: "UTILITY",
    components: [
      { type: "HEADER", format: "TEXT", text: "الطلب {{1}} جاهز", example: { header_text: ["1024-88"] } },
      { type: "BODY", text: "أهلًا {{1}}، جهّزنا طلبك.\nاستلمه من *{{2}}* قبل {{3}}. أحضر هذه الرسالة معك.", example: { body_text: [["سلمى", "المعادي، شارع 9", "8 مساءً"]] } },
      { type: "FOOTER", text: "أرسل «توقف» لإيقاف التحديثات" },
      { type: "BUTTONS", buttons: [
        { type: "QUICK_REPLY", text: "أنا في الطريق" },
        { type: "QUICK_REPLY", text: "يوم آخر" },
        { type: "URL", text: "عرض على الخريطة", url: "https://shop.example/map" },
      ] },
    ],
  },
}

const BROKEN: Record<PanelLang, string[]> = {
  en: ["{{1}}, your order is packed. Collect it from {{3}}", "Order {{1}}", "Buy again", "Our shop", "Rate us", "Call us"],
  fr: ["{{1}}, votre commande est emballée. Retirez-la à {{3}}", "Commande {{1}}", "Racheter", "La boutique", "Votre avis", "Nous appeler"],
  ar: ["{{1}}، جهّزنا طلبك. استلمه من {{3}}", "طلب {{1}}", "اشترِ مرة أخرى", "المتجر", "قيّمنا", "اتصل بنا"],
}

export function brokenTemplate(lang: PanelLang): WhatsAppTemplate {
  const [body, footer, one, two, three, four] = BROKEN[lang]
  return {
    language: lang,
    components: [
      { type: "HEADER", format: "IMAGE" },
      { type: "BODY", text: body },
      { type: "FOOTER", text: footer },
      { type: "BUTTONS", buttons: [
        { type: "QUICK_REPLY", text: one },
        { type: "URL", text: two, url: "https://shop.example" },
        { type: "QUICK_REPLY", text: three },
        { type: "PHONE_NUMBER", text: four, phone_number: "+201001234567" },
      ] },
    ],
  }
}

export const PHONE_SAMPLES = ["01001234567", "٠١٠٠١٢٣٤٥٦٧", "00966512345678", "+971 50 123 4567"]

export const OTP_MESSAGE: Record<PanelLang, string> = {
  en: "482913 is your code. It ends in 5 minutes.",
  fr: "482913 est votre code. Il expire dans 5 minutes.",
  ar: "رمزك هو ٤٨٢٩١٣ وينتهي بعد ٥ دقائق.",
}

export const PANEL: Record<
  PanelLang,
  {
    phone: string
    code: string
    use: string
    firstMessage: string
    value: string
    nothing: string
    fine: string
    broken: string
    demoCode: string
  }
> = {
  en: { phone: "Mobile number", code: "Code", use: "Paste it", firstMessage: "Hello, I have a question", value: "Value", nothing: "empty until the number is complete", fine: "In order", broken: "With mistakes", demoCode: "Nothing is sent here. The code is" },
  fr: { phone: "Numéro de mobile", code: "Code", use: "Coller", firstMessage: "Bonjour, j’ai une question", value: "Valeur", nothing: "vide tant que le numéro est incomplet", fine: "En règle", broken: "Avec des erreurs", demoCode: "Rien n’est envoyé ici. Le code est" },
  ar: { phone: "رقم المحمول", code: "رمز التحقق", use: "الصقها", firstMessage: "أهلًا، عندي سؤال", value: "القيمة", nothing: "فارغة حتى يكتمل الرقم", fine: "قالب سليم", broken: "قالب فيه أخطاء", demoCode: "لا نرسل شيئًا هنا. الرمز هو" },
}

export const CODE: Record<string, string> = {
  "chat-thread": `import { ChatThread } from "@/components/ui/chat-thread"

<ChatThread
  locale="ar"
  timeZone="Africa/Cairo"
  messages={[
    { id: "1", kind: "in", author: "سلمى", at: "2026-12-26T14:31:00Z", text: "هل *الرمادي* متاح؟" },
    { id: "2", kind: "out", author: "عمر", bot: true, status: "read", at: "2026-12-26T14:32:00Z", text: "نعم، بقي زوجان." },
  ]}
/>`,
  "template-preview": `import { TemplatePreview } from "@/components/ui/template-preview"

// template: one entry of GET /{waba-id}/message_templates
<TemplatePreview
  template={template}
  values={{ header: ["1024-88"], body: ["Salma", "Maadi, Road 9", "8 pm"] }}
/>`,
  "window-countdown": `import { WindowCountdown } from "@/components/ui/window-countdown"

<WindowCountdown
  lastMessageAt={conversation.lastCustomerMessageAt}
  onClose={() => setTemplatesOnly(true)}
/>`,
  "phone-input": `import { PhoneInput } from "@/components/ui/phone-input"

const [phone, setPhone] = useState("")

<PhoneInput
  id="phone"
  name="phone"
  defaultCountry="SA"
  value={phone}            // "+966512345678"
  onValueChange={setPhone}
/>`,
  "otp-input": `import { OtpInput } from "@/components/ui/otp-input"

<OtpInput
  id="code"
  length={6}
  groups={[3, 3]}
  digits="arab"            // shows ٤٨٢, gives "482"
  onComplete={(code) => verify(code)}
/>`,
  "verify-phone": `import { VerifyPhone } from "@/components/verify-phone"

<VerifyPhone
  defaultCountry="EG"
  sendCode={(phone) => post("/api/otp/send", { phone })}
  checkCode={(phone, code) => post("/api/otp/check", { phone, code })}
  onVerified={(phone) => signIn(phone)}
/>`,
  "chat-button": `import { ChatButton } from "@/components/ui/chat-button"

<ChatButton to="0100 123 4567" country="EG" text="Hello, I have a question" />
<ChatButton channel="messenger" to="your.page" tone="channel" />`,
}
