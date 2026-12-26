export type PageLang = "en" | "ar"

export type SectionId =
  | "domain-search"
  | "dns-records-table"
  | "domain-expiry-badge"
  | "usage-meter"
  | "plan-comparison"
  | "code-block"

export type PageText = {
  meta: { title: string; description: string }
  title: string
  lead: string
  /** What the index calls the panel at the top of the page. */
  panel: { title: string; about: string }
  sections: Record<SectionId, { title: string; about: string; note?: string }>
  helpers: { title: string; about: string; rows: Record<string, string> }
  start: { title: string; steps: string[] }
  tools: { title: string; rows: { name: string; about: string; href: string }[] }
  directions: string
  ltr: string
  rtl: string
  index: string
  install: string
  copy: string
  copied: string
  code: string
  theme: string
  other: { label: string; href: string; lang: PageLang }
  footer: string
}

export const TEXT: Record<PageLang, PageText> = {
  en: {
    meta: {
      title: "Hosting and domain panel components for shadcn/ui | ArabyHost",
      description:
        "React and Tailwind v4 components for hosting panels, ready for right-to-left pages: domain search with Arabic names, DNS records table, expiry badge, usage meter, plans. MIT.",
    },
    title: "Parts for a hosting panel, in both directions",
    lead: "Eight components and two helpers for React, shadcn/ui and Tailwind CSS v4: domains, DNS, usage, plans and terminal output. In Arabic, English and French, under the MIT licence.",
    panel: {
      title: "Domain panel",
      about: "One domain on one card, made of the parts below",
    },
    sections: {
      "domain-search": {
        title: "Domain search",
        about:
          "You bring the check, it does the rest: Arabic names with their xn-- form, spaces to hyphens, whole addresses pasted in, and a clear reason when a name cannot be a domain.",
        note: "The answers and prices here are made up.",
      },
      "dns-records-table": {
        title: "DNS records table",
        about:
          "Stays left to right in an Arabic page, because records do. Copies one value or all of it as a zone file. On a phone each record becomes a card.",
      },
      "domain-expiry-badge": {
        title: "Domain expiry badge",
        about:
          "Says when in the words of the language. Calm when the domain renews by itself, louder as the last day comes near.",
      },
      "usage-meter": {
        title: "Usage meter",
        about:
          "How much, of how much, filled by what. Also when there is no limit, and when somebody went over it.",
      },
      "plan-comparison": {
        title: "Plan comparison",
        about:
          "The big number is what is charged. The saving is worked out from your two prices and is not shown when there is none. A phone shows one plan at a time.",
        note: "These plans are made up.",
      },
      "code-block": {
        title: "Code and terminal block",
        about:
          "Arabic comments do not turn the code around. A terminal copies its commands without the prompt. Hidden direction characters, the trick behind CVE-2021-42574, are drawn where they hide.",
      },
    },
    helpers: {
      title: "Small parts",
      about: "They come with the components that need them, or alone.",
      rows: {
        "copy-button": "Copies a text and says so to screen readers",
        "domain-name": "Reads a typed domain, to punycode and back",
        "dns-zone": "Records to zone file lines, and what a TXT is for",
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
      title: "Reading about domains",
      rows: [
        {
          name: "Domains in Arabic letters",
          about: "What works, what does not, and how xn-- comes in",
          href: "https://arabyhost.com/en/guides/arabic-script-domains/",
        },
        {
          name: "When a domain expires",
          about: "The days after the last day, one by one",
          href: "https://arabyhost.com/en/guides/domain-expired-what-happens/",
        },
        {
          name: "Free tools",
          about: "DNS, email and SEO checks in the browser",
          href: "https://arabyhost.com/en/tools/",
        },
      ],
    },
    directions: "Direction",
    ltr: "Left to right",
    rtl: "Right to left",
    index: "Components",
    install: "Install",
    copy: "Copy",
    copied: "Copied",
    code: "Code",
    theme: "Light or dark",
    other: { label: "العربية", href: "/ui/ar/", lang: "ar" },
    footer:
      "Made in Cairo by ArabyHost, web hosting and domains for Egypt and the Arab world.",
  },
  ar: {
    meta: {
      title: "مكونات لوحات الاستضافة والدومينات لـ shadcn/ui | عربي هوست",
      description:
        "مكونات React و Tailwind v4 للوحات الاستضافة تعمل من اليمين لليسار: بحث عن الدومين بالأسماء العربية، وجدول سجلات DNS، وتاريخ الانتهاء، وعدّاد الاستهلاك، ومقارنة الباقات.",
    },
    title: "أجزاء لوحة الاستضافة، من الاتجاهين",
    lead: "ثمانية مكونات وأداتان مساعدتان لـ React و shadcn/ui و Tailwind CSS v4: الدومينات و DNS والاستهلاك والباقات والطرفية. بالعربية والإنجليزية والفرنسية، وبرخصة MIT.",
    panel: {
      title: "لوحة الدومين",
      about: "دومين واحد في بطاقة واحدة من الأجزاء التالية",
    },
    sections: {
      "domain-search": {
        title: "البحث عن دومين",
        about:
          "عليك دالة الفحص وعليه الباقي: الأسماء العربية مع صيغة \u2066xn--\u2069، والمسافات تصبح شرطات، ويقبل عنوانًا كاملًا ملصقًا، ويشرح لماذا لا يصلح الاسم دومينًا.",
        note: "الإجابات والأسعار هنا للعرض فقط.",
      },
      "dns-records-table": {
        title: "جدول سجلات DNS",
        about:
          "يبقى من اليسار لليمين في الصفحة العربية لأن السجلات تُقرأ هكذا. ينسخ قيمة واحدة أو كل السجلات كملف Zone. وعلى الهاتف يصبح كل سجل بطاقة.",
      },
      "domain-expiry-badge": {
        title: "تاريخ انتهاء الدومين",
        about:
          "يقول متى بكلمات اللغة نفسها. هادئ إذا كان الدومين يتجدد وحده، ويزداد وضوحًا كلما اقترب آخر يوم.",
      },
      "usage-meter": {
        title: "عدّاد الاستهلاك",
        about:
          "كم استُهلك، من كم، وفي ماذا. ويعمل أيضًا حين لا يوجد حد، وحين يتجاوزه أحد.",
      },
      "plan-comparison": {
        title: "مقارنة الباقات",
        about:
          "الرقم الكبير هو ما يُدفع فعلًا. التوفير محسوب من سعريك، ولا يظهر إن لم يوجد. وعلى الهاتف تظهر باقة واحدة في كل مرة.",
        note: "هذه الباقات للعرض فقط.",
      },
      "code-block": {
        title: "الكود والطرفية",
        about:
          "التعليقات العربية لا تقلب الكود. وتنسخ الطرفية أوامرها دون علامة السطر. وأحرف الاتجاه المخفية التي تُظهر الكود على غير حقيقته تظهر في مكانها.",
      },
    },
    helpers: {
      title: "قطع صغيرة",
      about: "تُثبّت مع المكونات التي تحتاجها، أو وحدها.",
      rows: {
        "copy-button": "ينسخ نصًا ويخبر قارئ الشاشة",
        "domain-name": "يقرأ الدومين المكتوب ويحوله إلى punycode ويعيده",
        "dns-zone": "السجلات كأسطر ملف Zone، والغرض من سجل TXT",
      },
    },
    start: {
      title: "البداية",
      steps: [
        "مشروع فيه shadcn/ui و Tailwind CSS v4. يعمل مع Radix و Base UI و React Aria، لأننا لا نستخدم إلا شكل الزر.",
        "انسخ أمر المكون. تأتي معه أدواته المساعدة، وتصبح الملفات ملكك.",
        "للعربية ضع \u2066dir=\"rtl\"\u2069 و \u2066lang=\"ar\"\u2069 على الصفحة، ومرّر \u2066locale=\"ar\"\u2069.",
      ],
    },
    tools: {
      title: "للقراءة عن الدومينات",
      rows: [
        {
          name: "الدومينات بالحروف العربية",
          about: "ما الذي يعمل وما الذي لا يعمل، وما علاقة \u2066xn--\u2069",
          href: "https://arabyhost.com/guides/arabic-script-domains/",
        },
        {
          name: "ماذا يحدث بعد انتهاء الدومين",
          about: "ما بعد آخر يوم، يومًا بيوم",
          href: "https://arabyhost.com/guides/domain-expired-what-happens/",
        },
        {
          name: "أدوات مجانية",
          about: "فحص DNS والبريد وSEO من المتصفح",
          href: "https://arabyhost.com/tools/",
        },
      ],
    },
    directions: "الاتجاه",
    ltr: "من اليسار لليمين",
    rtl: "من اليمين لليسار",
    index: "المكونات",
    install: "التثبيت",
    copy: "نسخ",
    copied: "نُسخ",
    code: "الكود",
    theme: "فاتح أو داكن",
    other: { label: "English", href: "/ui/", lang: "en" },
    footer:
      "صُنعت في القاهرة في عربي هوست، استضافة ودومينات لمصر والعالم العربي.",
  },
}
