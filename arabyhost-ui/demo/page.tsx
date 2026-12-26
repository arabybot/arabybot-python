import * as React from "react"
import { MoonIcon, SunIcon } from "lucide-react"

import { DomainPanel } from "@/components/domain-panel"
import { CodeBlock } from "@/components/ui/code-block"
import { CopyButton } from "@/components/ui/copy-button"
import { DnsRecordsTable } from "@/components/ui/dns-records-table"
import { DomainExpiryBadge } from "@/components/ui/domain-expiry-badge"
import { DomainSearch } from "@/components/ui/domain-search"
import { PlanComparison } from "@/components/ui/plan-comparison"
import { UsageMeter } from "@/components/ui/usage-meter"
import { showDomain } from "@/lib/domain-name"
import { cn } from "@/lib/utils"

import {
  blocks,
  CODE,
  EXPIRY,
  NOW,
  planTable,
  pretend,
  RECORDS,
  SEARCH,
  TLDS,
  usage,
  type PanelLang,
} from "./data"
import { TEXT, type PageLang, type PageText, type SectionId } from "./text"

const HOME = "https://arabyhost.com/ui"
const REPO = "https://github.com/arabyhost/ui"

const Text = React.createContext<{ t: PageText; lang: PageLang }>({
  t: TEXT.en,
  lang: "en",
})
const useText = () => React.useContext(Text)

export function Page({ lang }: { lang: PageLang }) {
  const t = TEXT[lang]
  const shared = React.useMemo(() => ({ t, lang }), [t, lang])
  return (
    <Text.Provider value={shared}>
      <header className="bg-band text-[#eef6f5]">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-5 py-4 sm:px-8">
          <a
            href={lang === "ar" ? "/ui/ar/" : "/ui/"}
            className="me-auto flex items-center gap-2.5 rounded-md font-bold"
          >
            <svg
              viewBox="0 0 181 197"
              fillRule="evenodd"
              aria-hidden="true"
              className="h-8 fill-[#eef6f5]"
            >
              <path d="M0 13Q0 0 13 0H34Q47 0 47 13V57H134V13Q134 0 147 0H168Q181 0 181 13V184Q181 197 168 197H147Q134 197 134 184V140H47V184Q47 197 34 197H13Q0 197 0 184ZM48 91H133Q139 91 139 97V98Q139 104 133 104H48Q42 104 42 98V97Q42 91 48 91Z" />
              <circle cx="125" cy="122" r="11" fill="#79e3cc" />
            </svg>
            <span dir="ltr">ArabyHost UI</span>
          </a>
          <a
            href={t.other.href}
            lang={t.other.lang}
            hrefLang={t.other.lang}
            className="rounded-md px-2.5 py-1.5 text-sm font-medium hover:bg-white/10"
          >
            {t.other.label}
          </a>
          <a
            href={REPO}
            className="hidden rounded-md px-2.5 py-1.5 text-sm font-medium hover:bg-white/10 sm:block"
          >
            GitHub
          </a>
          <ThemeButton label={t.theme} />
        </div>
      </header>

      <main>
        <div className="bg-band text-[#eef6f5]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-x-14 gap-y-10 px-5 pt-8 pb-14 sm:px-8 sm:pt-12 sm:pb-16 lg:grid-cols-[1fr_1.05fr]">
          <div>
            <h1 className="max-w-[15ch] text-[2.5rem] leading-[1.12] font-black text-balance sm:text-[3.25rem]">
              {t.title}
            </h1>
            <p className="mt-5 max-w-[52ch] text-base leading-relaxed text-[#b3cdca] sm:text-lg sm:leading-relaxed">
              {t.lead}
            </p>
          </div>
          <ZoneIndex />
        </div>
        </div>

        <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <PanelSection />

        <Section id="domain-search">
          <Pair>
            {(panel) => (
              <Card className="min-h-[21rem]">
                <SearchDemo panel={panel} />
              </Card>
            )}
          </Pair>
        </Section>

        <Section id="dns-records-table">
          <Pair stacked>
            {(panel) => (
              <Card>
                <DnsRecordsTable
                  locale={panel}
                  domain="example.com"
                  records={panel === "ar" ? RECORDS : RECORDS.slice(0, 6)}
                />
              </Card>
            )}
          </Pair>
        </Section>

        <Section id="domain-expiry-badge">
          <Pair>
            {(panel) => (
              <Card>
                <ul className="-my-2.5 divide-y">
                  {EXPIRY.map(({ domain, date, auto }) => (
                    <li
                      key={domain}
                      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2.5"
                    >
                      <bdi dir="ltr" className="text-sm font-medium">
                        {showDomain(domain)}
                      </bdi>
                      <DomainExpiryBadge
                        expiresAt={date}
                        autoRenew={auto}
                        now={NOW}
                        timeZone="Africa/Cairo"
                        locale={panel}
                        digits={panel === "ar" ? "arab" : "latn"}
                      />
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </Pair>
        </Section>

        <Section id="usage-meter">
          <Pair>
            {(panel) => (
              <Card className="grid grid-cols-1 gap-6">
                {usage(panel).map((one) => (
                  <UsageMeter
                    key={one.label}
                    {...one}
                    locale={panel}
                    digits={panel === "ar" ? "arab" : "latn"}
                  />
                ))}
              </Card>
            )}
          </Pair>
        </Section>

        <Section id="plan-comparison">
          <Pair stacked>
            {(panel) => (
              <Card>
                <PlanComparison
                  {...planTable(panel)}
                  currency="EGP"
                  currentPlan="small"
                  locale={panel}
                  digits={panel === "ar" ? "arab" : "latn"}
                  onChoose={() => {}}
                />
              </Card>
            )}
          </Pair>
        </Section>

        <Section id="code-block">
          <Pair>
            {(panel) => {
              const { terminal, config, trojan } = blocks(panel)
              return (
                <div className="grid grid-cols-1 gap-4">
                  <CodeBlock {...terminal} kind="terminal" locale={panel} />
                  <CodeBlock {...config} lineNumbers locale={panel} />
                  <CodeBlock {...trojan} locale={panel} />
                </div>
              )
            }}
          </Pair>
        </Section>

        <section className="border-t py-14">
          <h2 className="text-2xl font-bold sm:text-3xl">{t.helpers.title}</h2>
          <p className="mt-2 text-muted-foreground">{t.helpers.about}</p>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {Object.entries(t.helpers.rows).map(([name, about]) => (
              <li key={name} className="rounded-xl border bg-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <code dir="ltr" className="font-mono text-sm font-medium">
                    {name}
                  </code>
                  <CopyButton
                    value={command(name)}
                    label={`${t.copy}: ${name}`}
                    locale={lang}
                  />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{about}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="grid grid-cols-1 gap-x-14 gap-y-6 border-t py-14 lg:grid-cols-[1fr_2fr]">
          <h2 className="text-2xl font-bold sm:text-3xl">{t.start.title}</h2>
          <div className="grid min-w-0 grid-cols-1 gap-6">
            <ol className="grid list-decimal gap-3 ps-6 marker:font-bold marker:text-muted-foreground">
              {t.start.steps.map((step) => (
                <li key={step} className="max-w-[64ch] ps-1">
                  {step}
                </li>
              ))}
            </ol>
            <CodeBlock
              kind="terminal"
              locale={lang}
              code={`$ npx shadcn@latest registry add @arabyhost=${HOME}/r/{name}.json\n$ npx shadcn@latest add @arabyhost/domain-search @arabyhost/usage-meter`}
            />
          </div>
        </section>

        <section className="border-t py-14">
          <h2 className="text-2xl font-bold sm:text-3xl">{t.tools.title}</h2>
          <ul className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-3">
            {t.tools.rows.map((tool) => (
              <li key={tool.href}>
                <a
                  href={tool.href}
                  className="font-bold text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
                >
                  {tool.name}
                </a>
                <p className="mt-1 text-sm text-muted-foreground">
                  {tool.about}
                </p>
              </li>
            ))}
          </ul>
        </section>
        </div>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-baseline justify-between gap-x-10 gap-y-4 px-5 py-8 text-sm text-muted-foreground sm:px-8">
          <p className="max-w-[72ch]">{t.footer}</p>
          <p className="flex gap-5 font-medium">
            <a
              className="text-foreground hover:text-primary"
              href={
                lang === "ar"
                  ? "https://arabyhost.com/"
                  : "https://arabyhost.com/en/"
              }
            >
              arabyhost.com
            </a>
            <a className="text-foreground hover:text-primary" href={REPO}>
              GitHub
            </a>
          </p>
        </div>
      </footer>
    </Text.Provider>
  )
}

const command = (name: string) =>
  `npx shadcn@latest add ${HOME}/r/${name}.json`

/** The list of components, written as the zone file of this page. */
function ZoneIndex() {
  const { t } = useText()
  const rows: [string, string, string][] = [
    ["domain-panel", "BLOCK", t.panel.title],
    ...(Object.keys(t.sections) as SectionId[]).map(
      (id): [string, string, string] => [id, "UI", t.sections[id].title]
    ),
  ]
  return (
    <nav aria-label={t.index} dir="ltr" className="min-w-0 self-center">
      <p
        aria-hidden="true"
        className="px-2.5 pb-1.5 font-mono text-[0.8125rem] text-[#8fb3b0]"
      >
        $ORIGIN arabyhost.com/ui.
      </p>
      <ul>
        {rows.map(([id, type, title]) => (
          <li key={id} className="border-t border-white/12 last:border-b">
            <a
              href={`#${id}`}
              className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 px-2.5 py-2 hover:bg-white/8 sm:grid-cols-[12.5rem_1.5rem_3rem_1fr]"
            >
              <code className="font-mono text-[0.8125rem] text-[#79e3cc] sm:text-sm">
                {id}
              </code>
              <span
                aria-hidden="true"
                className="font-mono text-[0.8125rem] text-[#8fb3b0] max-sm:hidden"
              >
                IN
              </span>
              <span
                aria-hidden="true"
                className="font-mono text-[0.8125rem] text-[#8fb3b0] max-sm:hidden"
              >
                {type}
              </span>
              <span dir="auto" className="text-right text-sm">
                {title}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

const LANGS = {
  en: { dir: "ltr", name: "English" },
  fr: { dir: "ltr", name: "Français" },
  ar: { dir: "rtl", name: "العربية" },
} as const

function PanelSection() {
  const { t, lang } = useText()
  const [panel, setPanel] = React.useState<PanelLang>(lang)
  const [disk, boxes] = usage(panel)
  return (
    <section id="domain-panel" className="pt-12 pb-14">
      <Heading id="domain-panel" {...t.panel}>
        <Languages of={["en", "fr", "ar"]} value={panel} onChange={setPanel} />
      </Heading>
      <div dir={LANGS[panel].dir} lang={panel} data-panel={LANGS[panel].dir}>
        <DomainPanel
          domain="example.com"
          expiresAt="2027-01-12T12:00:00Z"
          records={RECORDS.slice(0, 5)}
          usage={[disk, boxes]}
          now={NOW}
          timeZone="Africa/Cairo"
          locale={panel}
          digits={panel === "ar" ? "arab" : "latn"}
        />
      </div>
      <Code id="domain-panel" />
    </section>
  )
}

function Section({
  id,
  children,
}: {
  id: SectionId
  children: React.ReactNode
}) {
  const { t } = useText()
  const { note, ...section } = t.sections[id]
  return (
    <section id={id} className="border-t pt-12 pb-14">
      <Heading id={id} {...section} />
      {children}
      {note ? (
        <p className="mt-3 text-sm text-muted-foreground">{note}</p>
      ) : null}
      <Code id={id} />
    </section>
  )
}

function Heading({
  id,
  title,
  about,
  children,
}: {
  id: string
  title: string
  about: string
  children?: React.ReactNode
}) {
  const { t, lang } = useText()
  return (
    <div className="mb-6">
      <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
      <p className="mt-2 max-w-[70ch] text-pretty text-muted-foreground">
        {about}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex max-w-full min-w-0 items-center gap-1">
          <pre
            dir="ltr"
            tabIndex={0}
            aria-label={t.install}
            className="min-w-0 overflow-x-auto rounded-md py-1 font-mono text-[0.8125rem] outline-none focus-visible:ring-3 max-sm:[overflow-wrap:anywhere] max-sm:whitespace-pre-wrap"
          >
            <span className="text-muted-foreground">npx shadcn@latest add </span>
            {`${HOME}/r/${id}.json`}
          </pre>
          <CopyButton
            value={command(id)}
            label={`${t.copy}: ${t.install} ${title}`}
            locale={lang}
          />
        </div>
        {children}
      </div>
    </div>
  )
}

function Code({ id }: { id: string }) {
  const { t, lang } = useText()
  return (
    <details className="mt-4">
      <summary className="w-fit cursor-pointer rounded-md text-sm font-bold marker:text-muted-foreground">
        {t.code}
      </summary>
      <CodeBlock code={CODE[id]} locale={lang} className="mt-3" />
    </details>
  )
}

/** The same thing twice: left to right, and right to left. */
function Pair({
  stacked,
  children,
}: {
  stacked?: boolean
  children: (panel: PanelLang) => React.ReactNode
}) {
  const { lang } = useText()
  const [left, setLeft] = React.useState<"en" | "fr">("en")
  return (
    // Left is left on both pages. One above the other, the reader's own
    // language comes first.
    <div
      dir="ltr"
      className={cn("grid grid-cols-1 gap-x-5 gap-y-7", !stacked && "lg:grid-cols-2")}
    >
      <div
        dir="ltr"
        lang={left}
        data-panel="ltr"
        className={cn(
          "min-w-0",
          lang === "ar" && (stacked ? "order-2" : "max-lg:order-2")
        )}
      >
        <div className="mb-2 flex h-8 items-center justify-between">
          <Direction dir="ltr" />
          <Languages of={["en", "fr"]} value={left} onChange={setLeft} />
        </div>
        <React.Fragment key={left}>{children(left)}</React.Fragment>
      </div>
      <div dir="rtl" lang="ar" data-panel="rtl" className="min-w-0">
        <div className="mb-2 flex h-8 items-center justify-between">
          <Direction dir="rtl" />
          <span className="px-2 text-sm font-bold">{LANGS.ar.name}</span>
        </div>
        {children("ar")}
      </div>
    </div>
  )
}

function Direction({ dir }: { dir: "ltr" | "rtl" }) {
  return (
    <code
      dir="ltr"
      className="font-mono text-[0.8125rem] text-muted-foreground"
    >
      {`dir="${dir}"`}
    </code>
  )
}

function Languages<Lang extends PanelLang>({
  of,
  value,
  onChange,
}: {
  of: readonly Lang[]
  value: Lang
  onChange: (lang: Lang) => void
}) {
  return (
    <span className="flex">
      {of.map((one) => (
        <button
          key={one}
          type="button"
          lang={one}
          aria-pressed={value === one}
          onClick={() => onChange(one)}
          className="rounded-md px-2 py-1 text-sm text-muted-foreground hover:text-foreground aria-pressed:font-bold aria-pressed:text-foreground"
        >
          {LANGS[one].name}
        </button>
      ))}
    </span>
  )
}

function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("rounded-xl border bg-card p-5 sm:p-6", className)}
      {...props}
    />
  )
}

function SearchDemo({ panel }: { panel: PanelLang }) {
  const box = React.useRef<HTMLDivElement>(null)
  // Search once by itself, so that there is something to look at.
  React.useEffect(() => {
    box.current?.querySelector("form")?.requestSubmit()
  }, [])
  const check = React.useCallback(
    (domains: string[], signal: AbortSignal) => pretend(domains, signal, panel),
    [panel]
  )
  return (
    <div ref={box}>
      <DomainSearch
        locale={panel}
        tlds={TLDS}
        defaultValue={SEARCH[panel]}
        check={check}
        onChoose={() => {}}
      />
    </div>
  )
}

function ThemeButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        const dark = document.documentElement.classList.toggle("dark")
        try {
          localStorage.setItem("theme", dark ? "dark" : "light")
        } catch {
          // A private window without storage: the choice lasts for this page.
        }
      }}
      className="inline-flex size-10 items-center justify-center rounded-md hover:bg-white/10"
    >
      <MoonIcon aria-hidden="true" className="size-5 dark:hidden" />
      <SunIcon aria-hidden="true" className="hidden size-5 dark:block" />
    </button>
  )
}
