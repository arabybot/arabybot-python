export type PageLang = "en" | "ar"

type SectionText = { title: string; about: string }

export type PageText = {
  meta: { title: string; description: string }
  title: string
  lead: string
  items: string
  sections: Record<
    | "chat-thread"
    | "template-preview"
    | "window-countdown"
    | "phone-input"
    | "otp-input"
    | "verify-phone"
    | "chat-button",
    SectionText
  >
  install: string
  copy: string
  copied: string
  code: string
  value: string
  nothing: string
  tryThese: string
  demoCode: string
  sample: Record<"fine" | "broken", string>
  helpers: { title: string; about: string; rows: Record<string, string> }
  start: { title: string; steps: string[] }
  tools: { title: string; rows: { name: string; about: string; href: string }[] }
  theme: string
  other: { label: string; href: string; lang: PageLang }
  footer: string
}

export const TEXT: Record<PageLang, PageText> = {
  en: {
    meta: {
      title: "Right-to-left chat and phone components for shadcn/ui | ArabyBot",
      description:
        "React and Tailwind v4 components that work from both directions: Arab phone numbers, one-time codes in Arabic digits, chat bubbles, WhatsApp template preview. MIT.",
    },
    title: "Chat and phone components that read from both sides",
    lead: "Seven components and five helpers for React, shadcn/ui and Tailwind CSS v4, in Arabic, English and French. Each one is live below in both directions. MIT licence, no account.",
    items: "Components",
    sections: {
      "chat-thread": {
        title: "Chat thread",
        about:
          "Customer, person, bot and team notes in one conversation. Every message keeps its own direction, and phone numbers do not come out back to front.",
      },
      "template-preview": {
        title: "WhatsApp template preview",
        about:
          "Takes the JSON of Meta's Graph API as it is. Fills in the variables, formats the text, and lists what Meta would refuse.",
      },
      "window-countdown": {
        title: "24-hour window countdown",
        about:
          "One cell for each hour you can still answer freely. Amber in the last two, and what to do once it is closed.",
      },
      "phone-input": {
        title: "Phone input",
        about:
          "Mobile numbers of the 22 Arab League countries. The number stays left to right, Arabic digits are read, and the value is E.164.",
      },
      "otp-input": {
        title: "OTP input",
        about:
          "One real field under the boxes, so the phone can fill it. Takes Arabic digits, and finds the code in a whole pasted message.",
      },
      "verify-phone": {
        title: "Verify a phone number",
        about:
          "The two fields above in one form, with the resend timer and the errors. You give it two functions: send the code, check the code.",
      },
      "chat-button": {
        title: "Click-to-chat button",
        about:
          "Opens WhatsApp, Messenger or Instagram. Write the number any way you like, in Arabic digits too.",
      },
    },
    install: "Install",
    copy: "Copy",
    copied: "Copied",
    code: "Code",
    value: "Value",
    nothing: "empty until the number is complete",
    tryThese: "Try",
    demoCode: "Nothing is sent here. The code is",
    sample: { fine: "In order", broken: "With mistakes" },
    helpers: {
      title: "Helpers",
      about:
        "The functions under the components. They are installed with them, and each one can be used alone.",
      rows: {
        "arabic-text": "Arabic digits, direction of a text, the six Arabic plurals",
        "arab-phone": "Reads and spaces Arab mobile numbers",
        "message-text": "WhatsApp formatting to React, safe inside Arabic",
        "whatsapp-template": "Fills and checks Meta's template JSON",
        "chat-link": "wa.me, m.me and ig.me addresses",
      },
    },
    start: {
      title: "Start",
      steps: [
        "Have a project with shadcn/ui and Tailwind CSS v4. Radix, Base UI and React Aria projects all work, because only the button style is used.",
        "Copy the command of a component. Its helpers come with it, and the files are yours.",
        "For Arabic, put dir=\"rtl\" and lang=\"ar\" on the page and pass locale=\"ar\".",
      ],
    },
    tools: {
      title: "The same rules, without code",
      rows: [
        {
          name: "Template checker",
          about: "Paste a message, see what Meta may refuse",
          href: "https://arabybot.com/tools/whatsapp-template-checker?lang=en",
        },
        {
          name: "Arab phone number checker",
          about: "Valid or not, network, international form",
          href: "https://arabybot.com/tools/arab-phone-number-checker?lang=en",
        },
        {
          name: "WhatsApp link generator",
          about: "A wa.me link with a first message",
          href: "https://arabybot.com/tools/whatsapp-link-generator?lang=en",
        },
      ],
    },
    theme: "Light or dark",
    other: { label: "العربية", href: "/ui/ar/", lang: "ar" },
    footer:
      "Made in Cairo by ArabyBot, one inbox for WhatsApp, Instagram and Messenger. WhatsApp, Messenger and Instagram are names of Meta, which has no part in this library.",
  },
  ar: {
    meta: {
      title: "مكونات محادثات وأرقام هاتف من اليمين لليسار لـ shadcn/ui | عربي بوت",
      description:
        "مكونات React و Tailwind v4 تعمل من الاتجاهين: أرقام الهاتف العربية، ورموز التحقق بالأرقام العربية، وفقاعات المحادثة، ومعاينة قوالب واتساب. برخصة MIT.",
    },
    title: "مكونات محادثة وأرقام هاتف تُقرأ من الجهتين",
    lead: "سبعة مكونات وخمس أدوات مساعدة لـ React و shadcn/ui و Tailwind CSS v4، بالعربية والإنجليزية والفرنسية. كل مكون يعمل أمامك في الاتجاهين. برخصة MIT وبلا حساب.",
    items: "المكونات",
    sections: {
      "chat-thread": {
        title: "المحادثة",
        about:
          "العميل والموظف والبوت وملاحظات الفريق في محادثة واحدة. لكل رسالة اتجاهها، ولا تنقلب أرقام الهاتف داخل النص العربي.",
      },
      "template-preview": {
        title: "معاينة قالب واتساب",
        about:
          "يأخذ JSON القالب من Graph API كما هو، فيملأ المتغيرات وينسّق النص ويعرض ما سترفضه ميتا.",
      },
      "window-countdown": {
        title: "عدّاد نافذة 24 ساعة",
        about:
          "خانة لكل ساعة يمكنك فيها الرد بحرية. تتحول إلى الكهرماني في آخر ساعتين، وتخبرك ماذا تفعل بعد انتهائها.",
      },
      "phone-input": {
        title: "حقل رقم الهاتف",
        about:
          "أرقام المحمول في الدول العربية الـ 22. يبقى الرقم من اليسار لليمين، ويقبل الأرقام العربية، والقيمة بصيغة E.164.",
      },
      "otp-input": {
        title: "حقل رمز التحقق",
        about:
          "حقل حقيقي واحد تحت الخانات ليملأه الهاتف وحده. يقبل الأرقام العربية، ويجد الرمز داخل رسالة كاملة ملصقة.",
      },
      "verify-phone": {
        title: "تأكيد رقم الهاتف",
        about:
          "الحقلان السابقان في نموذج واحد، مع عدّاد إعادة الإرسال ورسائل الخطأ. تعطيه دالتين: إرسال الرمز، والتحقق منه.",
      },
      "chat-button": {
        title: "زر المحادثة",
        about:
          "يفتح واتساب أو ماسنجر أو إنستغرام. اكتب الرقم بأي طريقة، وبالأرقام العربية أيضًا.",
      },
    },
    install: "التثبيت",
    copy: "نسخ",
    copied: "نُسخ",
    code: "الكود",
    value: "القيمة",
    nothing: "فارغة حتى يكتمل الرقم",
    tryThese: "جرّب",
    demoCode: "لا نرسل شيئًا هنا. الرمز هو",
    sample: { fine: "قالب سليم", broken: "قالب فيه أخطاء" },
    helpers: {
      title: "الأدوات المساعدة",
      about:
        "الدوال التي تعمل بها المكونات. تُثبّت معها، ويمكن استخدام كل واحدة وحدها.",
      rows: {
        "arabic-text": "الأرقام العربية، واتجاه النص، وصيغ الجمع الست",
        "arab-phone": "قراءة أرقام المحمول العربية وتنسيقها",
        "message-text": "تنسيق رسائل واتساب في React دون قلب الأرقام",
        "whatsapp-template": "ملء قوالب ميتا وفحصها",
        "chat-link": "روابط wa.me و m.me و ig.me",
      },
    },
    start: {
      title: "البداية",
      steps: [
        "مشروع فيه shadcn/ui و Tailwind CSS v4. يعمل مع Radix و Base UI و React Aria، لأننا لا نستخدم إلا شكل الزر.",
        "انسخ أمر المكون. تأتي معه أدواته المساعدة، وتصبح الملفات ملكك.",
        "للعربية ضع dir=\"rtl\" و lang=\"ar\" على الصفحة، ومرّر locale=\"ar\".",
      ],
    },
    tools: {
      title: "القواعد نفسها بلا كود",
      rows: [
        {
          name: "فاحص القوالب",
          about: "الصق رسالتك واعرف ما قد ترفضه ميتا",
          href: "https://arabybot.com/tools/whatsapp-template-checker",
        },
        {
          name: "فاحص أرقام الهاتف العربية",
          about: "صحيح أم لا، والشبكة، والصيغة الدولية",
          href: "https://arabybot.com/tools/arab-phone-number-checker",
        },
        {
          name: "منشئ روابط واتساب",
          about: "رابط wa.me مع رسالة أولى جاهزة",
          href: "https://arabybot.com/tools/whatsapp-link-generator",
        },
      ],
    },
    theme: "فاتح أو داكن",
    other: { label: "English", href: "/ui/", lang: "en" },
    footer:
      "صُنعت في القاهرة في عربي بوت، صندوق واحد لرسائل واتساب وإنستغرام وماسنجر. واتساب وماسنجر وإنستغرام أسماء تملكها ميتا، ولا علاقة لها بهذه المكتبة.",
  },
}
