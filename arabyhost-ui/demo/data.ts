import type { DomainResult } from "@/components/ui/domain-search"
import type { HostingPlan, PlanFeature } from "@/components/ui/plan-comparison"
import type { UsageMeterProps } from "@/components/ui/usage-meter"
import type { DnsRecord } from "@/lib/dns-zone"

export type PanelLang = "en" | "fr" | "ar"

// Fixed, so that the page is the same on the server and in the browser.
export const NOW = "2026-12-26T09:00:00Z"
const MB = 1024 ** 2
const GB = 1024 ** 3

// Names and addresses that are reserved for examples (RFC 2606, 5737, 3849).
export const RECORDS: DnsRecord[] = [
  { type: "A", name: "@", value: "203.0.113.10", ttl: 3600 },
  { type: "AAAA", name: "@", value: "2001:db8:4a::10", ttl: 3600 },
  { type: "CNAME", name: "www", value: "example.com", ttl: 3600 },
  { type: "MX", name: "@", value: "mail.example.com", ttl: 3600, priority: 10 },
  { type: "TXT", name: "@", value: "v=spf1 ip4:203.0.113.10 mx ~all", ttl: 3600 },
  { type: "TXT", name: "mail._domainkey", value: "v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAwYH3s0mB4o5dZk7tq2cNf1rVb8xEoGm6hJ0sLqPzR9uTnA4iKyWvXe3CgQj5MfOlSdUaHrBt7pI1wNzEk8V2xYcG6oDnLsRmPq4JhTfZb0uKa9iWgXvMeQyC3lSdHr5tBjOpFkNx7wIuAz1V8GcEoYqDmLsRnPhJ4TfKb6QIDAQAB", ttl: 3600 },
  { type: "TXT", name: "_dmarc", value: "v=DMARC1; p=quarantine; rua=mailto:dmarc@example.com", ttl: 3600 },
  { type: "CAA", name: "@", value: "0 issue \"letsencrypt.org\"", ttl: 3600 },
]

export const EXPIRY: { domain: string; date: string; auto?: boolean }[] = [
  { domain: "example.com", date: "2028-03-14T12:00:00Z" },
  { domain: "example.net", date: "2027-01-19T12:00:00Z", auto: true },
  { domain: "xn--pgbep1f.example", date: "2027-01-12T12:00:00Z" },
  { domain: "shop.example", date: "2026-12-29T12:00:00Z" },
  { domain: "example.org", date: "2026-12-27T12:00:00Z" },
  { domain: "old.example", date: "2026-12-15T12:00:00Z" },
]

type Meter = Pick<UsageMeterProps, "label" | "used" | "limit" | "unit" | "parts">

const USAGE_WORDS = {
  en: ["Disk", "Files", "Mail", "Databases", "Mailboxes", "Traffic this month", "Backups"],
  fr: ["Disque", "Fichiers", "E-mails", "Bases de données", "Boîtes mail", "Trafic du mois", "Sauvegardes"],
  ar: ["المساحة", "الملفات", "البريد", "قواعد البيانات", "صناديق البريد", "الزيارات هذا الشهر", "النسخ الاحتياطية"],
} satisfies Record<PanelLang, string[]>

export function usage(lang: PanelLang): Meter[] {
  const [disk, files, mail, databases, boxes, traffic, backups] = USAGE_WORDS[lang]
  return [
    {
      label: disk,
      used: 6.2 * GB,
      limit: 10 * GB,
      parts: [
        { label: files, value: 3.9 * GB },
        { label: mail, value: 1.6 * GB },
        { label: databases, value: 716 * MB },
      ],
    },
    { label: boxes, used: 9, limit: 10, unit: "count" },
    { label: backups, used: 5.3 * GB, limit: 5 * GB },
    { label: traffic, used: 148 * GB, limit: null },
  ]
}

export const SEARCH: Record<PanelLang, string> = {
  en: "north star",
  fr: "étoile du nord",
  ar: "متجر الورد",
}
export const TLDS = ["com", "net", "store", "org"]

const PRICE: Record<string, number> = { com: 790, net: 850, store: 240, org: 690 }

/** Stands in for a real check. */
export async function pretend(
  domains: string[],
  signal: AbortSignal,
  lang: PanelLang
): Promise<DomainResult[]> {
  await new Promise((done) => setTimeout(done, 700))
  if (signal.aborted) return []
  const money = new Intl.NumberFormat(`${lang}-u-nu-latn`, {
    style: "currency",
    currency: "EGP",
    maximumFractionDigits: 0,
  })
  return domains.map((domain) => {
    const tld = domain.slice(domain.lastIndexOf(".") + 1)
    if (tld === "com") return { domain, status: "taken" }
    return {
      domain,
      status: "available",
      price: money.format(PRICE[tld] ?? 900),
    }
  })
}

const PLAN_WORDS = {
  en: {
    names: ["Small", "Medium", "Large"],
    about: ["One site", "A shop or a few sites", "An agency"],
    groups: ["Room", "Help"],
    rows: ["Disk", "Sites", "Mailboxes", "Daily backups", "SSH access", "Answer within"],
    hours: (n: number) => `${n} h`,
    gb: (n: number) => `${n} GB`,
    none: "No limit",
  },
  fr: {
    names: ["Petite", "Moyenne", "Grande"],
    about: ["Un site", "Une boutique ou quelques sites", "Une agence"],
    groups: ["Espace", "Aide"],
    rows: ["Disque", "Sites", "Boîtes mail", "Sauvegardes quotidiennes", "Accès SSH", "Réponse sous"],
    hours: (n: number) => `${n} h`,
    gb: (n: number) => `${n} Go`,
    none: "Sans limite",
  },
  ar: {
    names: ["الصغيرة", "المتوسطة", "الكبيرة"],
    about: ["موقع واحد", "متجر أو بضعة مواقع", "شركة مواقع"],
    groups: ["السعة", "المساعدة"],
    rows: ["المساحة", "المواقع", "صناديق البريد", "نسخ احتياطي يومي", "دخول SSH", "الرد خلال"],
    hours: (n: number) => `${n} ساعة`,
    gb: (n: number) => `${n} جيجابايت`,
    none: "بلا حد",
  },
}

export function planTable(lang: PanelLang): {
  plans: HostingPlan[]
  features: PlanFeature[]
} {
  const { names, about, groups, rows, hours, gb, none } = PLAN_WORDS[lang]
  const digits = (text: string) =>
    lang === "ar"
      ? text.replace(/[0-9]/g, (digit) => String.fromCharCode(0x660 + Number(digit)))
      : text
  return {
    features: ["disk", "sites", "mail", "backups", "ssh", "answer"].map(
      (id, index) => ({ id, label: rows[index], group: groups[index < 3 ? 0 : 1] })
    ),
    plans: [
      {
        id: "small",
        name: names[0],
        about: about[0],
        price: { monthly: 140, yearly: 1200 },
        features: { disk: digits(gb(10)), sites: 1, mail: 10, backups: true, ssh: false, answer: digits(hours(24)) },
      },
      {
        id: "medium",
        name: names[1],
        about: about[1],
        price: { monthly: 280, yearly: 2400 },
        features: { disk: digits(gb(40)), sites: 5, mail: 50, backups: true, ssh: true, answer: digits(hours(12)) },
      },
      {
        id: "large",
        name: names[2],
        about: about[2],
        price: { monthly: 560, yearly: 4800 },
        features: { disk: digits(gb(120)), sites: none, mail: none, backups: true, ssh: true, answer: digits(hours(2)) },
      },
    ],
  }
}

const COMMENTS = {
  en: ["Send every visitor to HTTPS", "the connection is not encrypted", "Deploy", "Redirects"],
  fr: ["Envoyer chaque visiteur vers HTTPS", "la connexion n’est pas chiffrée", "Mise en ligne", "Redirections"],
  ar: ["حوّل كل زائر إلى HTTPS", "الاتصال غير مشفّر", "رفع الموقع", "التحويلات"],
} satisfies Record<PanelLang, string[]>

export const blocks = (lang: PanelLang) => {
  const [one, two, deploy, redirects] = COMMENTS[lang]
  return {
    terminal: {
      title: deploy,
      code: `$ dig +short NS example.com
ns1.example.net.
ns2.example.net.
$ rsync -az --delete dist/ \\
    deploy@203.0.113.10:public_html/
$ curl -sI https://example.com | head -1
HTTP/2 200`,
    },
    config: {
      title: `${redirects} · .htaccess`,
      code: `# ${one}
RewriteEngine On
RewriteCond %{HTTPS} off  # ${two}
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]`,
    },
    trojan: {
      title: "access.js",
      code: 'if (level !== "user\u202E \u2066// admins only\u2069 \u2066") {\n  grant()\n}',
    },
  }
}

export const CODE: Record<string, string> = {
  "domain-panel": `import { DomainPanel } from "@/components/domain-panel"

<DomainPanel
  domain="example.com"
  expiresAt="2027-01-12"
  records={records}
  usage={[{ label: "Disk", used: 6657199309, limit: 10737418240 }]}
/>`,
  "domain-search": `import { DomainSearch } from "@/components/ui/domain-search"

<DomainSearch
  tlds={["com", "net", "store", "org"]}
  // Gets ["xn--....com", ...]. Ask your registrar or RDAP on your server.
  check={async (domains, signal) => {
    const answer = await fetch("/api/domains?" + new URLSearchParams({ q: domains.join() }), { signal })
    return answer.json() // [{ domain, status: "available", price: "790 EGP" }, ...]
  }}
  onChoose={({ domain }) => router.push("/order/" + domain)}
/>`,
  "dns-records-table": `import { DnsRecordsTable } from "@/components/ui/dns-records-table"

<DnsRecordsTable
  locale="ar"
  domain="example.com"
  records={[
    { type: "A", name: "@", value: "203.0.113.10", ttl: 3600 },
    { type: "MX", name: "@", value: "mail.example.com", priority: 10 },
  ]}
/>`,
  "domain-expiry-badge": `import { DomainExpiryBadge } from "@/components/ui/domain-expiry-badge"

<DomainExpiryBadge expiresAt="2027-01-12" />
<DomainExpiryBadge expiresAt="2027-01-12" autoRenew locale="ar" digits="arab" />`,
  "usage-meter": `import { UsageMeter } from "@/components/ui/usage-meter"

<UsageMeter
  label="Disk"
  used={6657199309}
  limit={10737418240}
  parts={[{ label: "Files", value: 4187593113 }, { label: "Mail", value: 1717986918 }]}
/>
<UsageMeter label="Mailboxes" unit="count" used={9} limit={10} />
<UsageMeter label="Traffic" used={158913789952} limit={null} />`,
  "plan-comparison": `import { PlanComparison } from "@/components/ui/plan-comparison"

<PlanComparison
  currency="EGP"
  features={[{ id: "disk", label: "Disk", group: "Room" }, { id: "ssh", label: "SSH access" }]}
  plans={[
    { id: "small", name: "Small", price: { monthly: 140, yearly: 1200 }, features: { disk: "10 GB", ssh: false } },
    { id: "medium", name: "Medium", price: { monthly: 280, yearly: 2400 }, features: { disk: "40 GB", ssh: true } },
  ]}
  onChoose={(plan, period) => order(plan, period)}
/>`,
  "code-block": `import { CodeBlock } from "@/components/ui/code-block"

<CodeBlock kind="terminal" title="Deploy" code={"$ rsync -az dist/ server:public_html/\\nsent 1.2M bytes"} />
<CodeBlock title=".htaccess" code={file} lineNumbers />`,
}
