import { renderToString } from "react-dom/server"

import { Page } from "./page"
import { TEXT, type PageLang } from "./text"

const HOME = "https://arabyhost.com/ui/"

export const pages = [
  { lang: "en", dir: "ltr", path: "" },
  { lang: "ar", dir: "rtl", path: "ar/" },
] as const

export function render(lang: PageLang) {
  const { title, description } = TEXT[lang].meta
  const here = HOME + pages.find((page) => page.lang === lang)!.path
  return {
    html: renderToString(<Page lang={lang} />),
    head: [
      `<title>${title}</title>`,
      `<meta name="description" content="${description}" />`,
      `<link rel="canonical" href="${here}" />`,
      `<link rel="alternate" hreflang="en" href="${HOME}" />`,
      `<link rel="alternate" hreflang="ar" href="${HOME}ar/" />`,
      `<link rel="alternate" hreflang="x-default" href="${HOME}" />`,
      `<meta property="og:title" content="${title}" />`,
      `<meta property="og:description" content="${description}" />`,
      `<meta property="og:url" content="${here}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:image" content="${HOME}og-${lang}.png" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
    ].join("\n    "),
  }
}
