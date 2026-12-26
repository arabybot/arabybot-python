import * as React from "react"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  MoonIcon,
  SunIcon,
} from "lucide-react"

import { ChatButton } from "@/components/ui/chat-button"
import { ChatThread } from "@/components/ui/chat-thread"
import { OtpInput, readCode } from "@/components/ui/otp-input"
import { PhoneInput } from "@/components/ui/phone-input"
import { TemplatePreview } from "@/components/ui/template-preview"
import { WindowCountdown } from "@/components/ui/window-countdown"
import { VerifyPhone } from "@/components/verify-phone"
import { chatLink } from "@/lib/chat-link"
import { cn } from "@/lib/utils"

import {
  brokenTemplate,
  CODE,
  NOW,
  OTP_MESSAGE,
  PANEL,
  PHONE_SAMPLES,
  TEMPLATES,
  THREADS,
  type PanelLang,
} from "./data"
import { TEXT, type PageLang, type PageText } from "./text"

const HOME = "https://arabybot.com/ui"
const REPO = "https://github.com/arabybot/ui"
const HOUR = 60 * 60 * 1000

const Text = React.createContext<PageText>(TEXT.en)
const useText = () => React.useContext(Text)

export function Page({ lang }: { lang: PageLang }) {
  const t = TEXT[lang]
  const ids = Object.keys(t.sections) as (keyof typeof t.sections)[]

  return (
    <Text.Provider value={t}>
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-4 sm:px-8">
        <a
          href={t.other.lang === "ar" ? "/ui/" : "/ui/ar/"}
          className="me-auto flex items-center gap-2.5 rounded-md font-bold"
        >
          <img
            src={`${import.meta.env.BASE_URL}robot.webp`}
            alt=""
            width="40"
            height="40"
            className="size-10 rounded-[10px]"
          />
          <span dir="ltr">ArabyBot UI</span>
        </a>
        <a
          href={t.other.href}
          lang={t.other.lang}
          hrefLang={t.other.lang}
          className="rounded-md px-2.5 py-1.5 text-sm font-bold hover:bg-muted"
        >
          {t.other.label}
        </a>
        <a
          href={REPO}
          className="hidden rounded-md px-2.5 py-1.5 text-sm font-bold hover:bg-muted sm:block"
        >
          GitHub
        </a>
        <ThemeButton label={t.theme} />
      </header>

      <main className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 gap-x-16 gap-y-10 pt-8 pb-14 sm:pt-14 lg:grid-cols-[1.45fr_1fr]">
          <div>
            <h1 className="max-w-[16ch] text-[2.75rem] leading-[1.04] font-extrabold text-balance sm:text-6xl sm:leading-[1.04] rtl:leading-[1.2]">
              {t.title}
            </h1>
            <p className="mt-5 max-w-[56ch] text-lg leading-relaxed text-muted-foreground sm:text-xl">
              {t.lead}
            </p>
          </div>
          <nav aria-label={t.items} className="lg:pt-2">
            <ul className="border-t">
              {ids.map((id) => (
                <li key={id} className="border-b">
                  <a
                    href={`#${id}`}
                    className="flex items-baseline justify-between gap-4 py-2 hover:text-primary"
                  >
                    <span className="font-bold">{t.sections[id].title}</span>
                    <code
                      dir="ltr"
                      className="font-mono text-[0.8125rem] text-muted-foreground max-sm:hidden"
                    >
                      {id}
                    </code>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <Section id="chat-thread">
          <Stage pageLang={lang}>
            {(panel) => (
              <ChatThread
                locale={panel}
                timeZone="Africa/Cairo"
                now={NOW}
                messages={THREADS[panel]}
              />
            )}
          </Stage>
        </Section>

        <Section id="template-preview">
          <Stage pageLang={lang}>
            {(panel) => <TemplateDemo panel={panel} />}
          </Stage>
        </Section>

        <Section id="window-countdown">
          <Stage pageLang={lang}>
            {(panel) => <WindowDemo panel={panel} />}
          </Stage>
        </Section>

        <Section id="phone-input">
          <Stage pageLang={lang}>
            {(panel) => <PhoneDemo panel={panel} />}
          </Stage>
        </Section>

        <Section id="otp-input">
          <Stage pageLang={lang}>{(panel) => <OtpDemo panel={panel} />}</Stage>
        </Section>

        <Section id="verify-phone">
          <Stage pageLang={lang}>
            {(panel) => <VerifyDemo panel={panel} />}
          </Stage>
        </Section>

        <Section id="chat-button">
          <Stage pageLang={lang}>
            {(panel) => <ButtonDemo panel={panel} />}
          </Stage>
        </Section>

        <section className="grid grid-cols-1 gap-x-16 gap-y-8 border-t py-14 lg:grid-cols-[1fr_1.45fr]">
          <div>
            <h2 className="text-3xl font-extrabold">{t.helpers.title}</h2>
            <p className="mt-2 max-w-[44ch] text-muted-foreground">
              {t.helpers.about}
            </p>
          </div>
          <ul className="border-t">
            {Object.entries(t.helpers.rows).map(([name, about]) => (
              <li
                key={name}
                className="flex items-center gap-4 border-b py-2.5"
              >
                <div className="grid min-w-0 flex-1 gap-x-6 sm:grid-cols-[13rem_1fr] sm:items-baseline">
                  <span>
                    <code dir="ltr" className="font-mono text-[0.9375rem]">
                      {name}
                    </code>
                  </span>
                  <span className="text-muted-foreground">{about}</span>
                </div>
                <CopyIconButton
                  value={command(name)}
                  label={`${t.copy}: ${name}`}
                />
              </li>
            ))}
          </ul>
        </section>

        <section className="grid grid-cols-1 gap-x-16 gap-y-8 border-t py-14 lg:grid-cols-[1fr_1.45fr]">
          <h2 className="text-3xl font-extrabold">{t.start.title}</h2>
          <div className="grid min-w-0 grid-cols-1 gap-6">
            <ol className="grid list-decimal gap-3 ps-6 marker:font-bold marker:text-muted-foreground">
              {t.start.steps.map((step) => (
                <li key={step} className="max-w-[64ch] ps-1">
                  {step}
                </li>
              ))}
            </ol>
            <Code wrap>{`npx shadcn@latest registry add @arabybot=${HOME}/r/{name}.json\nnpx shadcn@latest add @arabybot/phone-input @arabybot/otp-input`}</Code>
          </div>
        </section>

        <section className="border-t py-14">
          <h2 className="text-3xl font-extrabold">{t.tools.title}</h2>
          <ul className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-3">
            {t.tools.rows.map((tool) => (
              <li key={tool.href}>
                <a
                  href={tool.href}
                  className="font-bold text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
                >
                  {tool.name}
                </a>
                <p className="mt-0.5 text-muted-foreground">{tool.about}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-baseline justify-between gap-x-10 gap-y-4 px-5 py-8 text-sm text-muted-foreground sm:px-8">
          <p className="max-w-[72ch]">{t.footer}</p>
          <p className="flex gap-5">
            <a
              className="font-bold text-foreground hover:text-primary"
              href={
                lang === "ar"
                  ? "https://arabybot.com/"
                  : "https://arabybot.com/?lang=en"
              }
            >
              arabybot.com
            </a>
            <a
              className="font-bold text-foreground hover:text-primary"
              href={REPO}
            >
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

function Section({
  id,
  children,
}: {
  id: keyof PageText["sections"]
  children: React.ReactNode
}) {
  const t = useText()
  const { title, about } = t.sections[id]
  return (
    <section id={id} className="border-t pt-12 pb-14">
      <h2 className="text-3xl font-extrabold">{title}</h2>
      <p className="mt-2 max-w-[68ch] text-muted-foreground">{about}</p>
      <div className="mt-5 mb-5 flex max-w-full items-center gap-2">
        <pre
          dir="ltr"
          tabIndex={0}
          aria-label={t.install}
          className="min-w-0 overflow-x-auto rounded-md py-1 font-mono text-[0.875rem] outline-none focus-visible:ring-3 max-sm:[overflow-wrap:anywhere] max-sm:whitespace-pre-wrap"
        >
          <span className="text-muted-foreground">npx shadcn@latest add </span>
          {`${HOME}/r/${id}.json`}
        </pre>
        <CopyIconButton
          value={command(id)}
          label={`${t.copy}: ${t.install} ${title}`}
        />
      </div>
      {children}
      <details className="group mt-4">
        <summary className="w-fit cursor-pointer rounded-md font-bold marker:text-muted-foreground">
          {t.code}
        </summary>
        <div className="mt-3">
          <Code>{CODE[id]}</Code>
        </div>
      </details>
    </section>
  )
}

/** The two directions, face to face. */
function Stage({
  pageLang,
  children,
}: {
  pageLang: PageLang
  children: (panel: PanelLang) => React.ReactNode
}) {
  const [left, setLeft] = React.useState<"en" | "fr">("en")
  return (
    // Left is left on both pages, so the halves do not follow the page. On a
    // phone they are one above the other, with the reader's language first.
    <div
      dir="ltr"
      className="grid grid-cols-1 overflow-hidden rounded-xl border bg-(--stage) md:grid-cols-2"
    >
      <div
        dir="ltr"
        lang={left}
        data-panel="ltr"
        className={cn(
          "flex min-w-0 flex-col md:border-e",
          pageLang === "ar" && "max-md:order-2 max-md:border-t"
        )}
      >
        <div className="flex h-11 items-center gap-1 border-b px-5 text-sm sm:px-7">
          <Direction dir="ltr" />
          <span className="ms-auto flex">
            {(["en", "fr"] as const).map((one) => (
              <button
                key={one}
                type="button"
                lang={one}
                aria-pressed={left === one}
                onClick={() => setLeft(one)}
                className="rounded-md px-2 py-0.5 text-muted-foreground hover:text-foreground aria-pressed:font-bold aria-pressed:text-foreground"
              >
                {one === "en" ? "English" : "Français"}
              </button>
            ))}
          </span>
        </div>
        <div key={left} className="grow p-5 sm:p-7">
          {children(left)}
        </div>
      </div>
      <div
        dir="rtl"
        lang="ar"
        data-panel="rtl"
        className={cn(
          "flex min-w-0 flex-col",
          pageLang === "en" && "max-md:border-t"
        )}
      >
        <div className="flex h-11 items-center gap-1 border-b px-5 text-sm sm:px-7">
          <Direction dir="rtl" />
          <span className="ms-auto px-2 font-bold">العربية</span>
        </div>
        <div className="grow p-5 sm:p-7">{children("ar")}</div>
      </div>
    </div>
  )
}

function Direction({ dir }: { dir: "ltr" | "rtl" }) {
  const Arrow = dir === "ltr" ? ArrowRightIcon : ArrowLeftIcon
  return (
    <span className="flex items-center gap-2 text-muted-foreground">
      <code dir="ltr" className="font-mono text-[0.8125rem]">
        {`dir="${dir}"`}
      </code>
      <Arrow aria-hidden="true" className="size-4" />
    </span>
  )
}

function TemplateDemo({ panel }: { panel: PanelLang }) {
  const [kind, setKind] = React.useState<"fine" | "broken">("fine")
  return (
    <div className="grid grid-cols-1 gap-5">
      <TemplatePreview
        key={kind}
        locale={panel}
        template={kind === "fine" ? TEMPLATES[panel] : brokenTemplate(panel)}
      />
      <Try>
        {(["fine", "broken"] as const).map((one) => (
          <TryButton key={one} pressed={kind === one} onClick={() => setKind(one)}>
            {PANEL[panel][one]}
          </TryButton>
        ))}
      </Try>
    </div>
  )
}

function WindowDemo({ panel }: { panel: PanelLang }) {
  // The page is made once and read later: count from the moment it is opened.
  const [opened, setOpened] = React.useState<number | null>(null)
  React.useEffect(() => {
    const timer = setTimeout(() => setOpened(Date.now()), 0)
    return () => clearTimeout(timer)
  }, [])
  const base = opened ?? Date.parse(NOW)
  return (
    <div className="grid grid-cols-1 gap-8">
      {[4.79, 22.62, 26].map((hours) => (
        <WindowCountdown
          key={hours}
          locale={panel}
          digits={panel === "ar" ? "arab" : "latn"}
          timeZone="Africa/Cairo"
          lastMessageAt={base - hours * HOUR}
          now={opened === null ? NOW : undefined}
        />
      ))}
    </div>
  )
}

function PhoneDemo({ panel }: { panel: PanelLang }) {
  const id = React.useId()
  const [sample, setSample] = React.useState(PHONE_SAMPLES[0])
  const [round, setRound] = React.useState(0)
  const [value, setValue] = React.useState("+201001234567")
  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="grid gap-2">
        <label htmlFor={id} className="text-sm font-bold">
          {PANEL[panel].phone}
        </label>
        <PhoneInput
          key={round}
          id={id}
          locale={panel}
          defaultValue={sample}
          onValueChange={setValue}
        />
      </div>
      <Output label={PANEL[panel].value} empty={PANEL[panel].nothing}>
        {value}
      </Output>
      <Try>
        {PHONE_SAMPLES.map((one) => (
          <TryButton
            key={one}
            pressed={false}
            onClick={() => {
              setSample(one)
              setRound(round + 1)
              setValue(E164[one])
            }}
          >
            <bdi dir="ltr">{one}</bdi>
          </TryButton>
        ))}
      </Try>
    </div>
  )
}

const E164: Record<string, string> = {
  [PHONE_SAMPLES[0]]: "+201001234567",
  [PHONE_SAMPLES[1]]: "+201001234567",
  [PHONE_SAMPLES[2]]: "+966512345678",
  [PHONE_SAMPLES[3]]: "+971501234567",
}

function OtpDemo({ panel }: { panel: PanelLang }) {
  const id = React.useId()
  const [code, setCode] = React.useState("4829")
  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="grid justify-items-start gap-2">
        <label htmlFor={id} className="text-sm font-bold">
          {PANEL[panel].code}
        </label>
        <OtpInput
          id={id}
          groups={[3, 3]}
          digits={panel === "ar" ? "arab" : "latn"}
          value={code}
          onValueChange={setCode}
        />
      </div>
      <Output label={PANEL[panel].value}>{code}</Output>
      <Try>
        <span className="basis-full rounded-lg rounded-ss-sm bg-muted px-3.5 py-2 text-foreground sm:basis-auto">
          {OTP_MESSAGE[panel]}
        </span>
        <TryButton
          pressed={false}
          onClick={() => setCode(readCode(OTP_MESSAGE[panel], 6))}
        >
          {PANEL[panel].use}
        </TryButton>
      </Try>
    </div>
  )
}

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

function VerifyDemo({ panel }: { panel: PanelLang }) {
  return (
    <div className="grid grid-cols-1 gap-5">
      <VerifyPhone
        locale={panel}
        digits={panel === "ar" ? "arab" : "latn"}
        resendAfter={45}
        sendCode={() => pause(500).then(() => undefined)}
        checkCode={(_, code) => pause(500).then(() => code === "246810")}
      />
      <p className="text-sm text-muted-foreground">
        {PANEL[panel].demoCode}{" "}
        <bdi className="font-mono text-foreground">246810</bdi>
      </p>
    </div>
  )
}

function ButtonDemo({ panel }: { panel: PanelLang }) {
  // The page only shows the address: the number belongs to nobody we know.
  const stay = (event: React.MouseEvent) => event.preventDefault()
  const link = {
    to: "٠١٠٠ ١٢٣ ٤٥٦٧",
    country: "EG",
    text: PANEL[panel].firstMessage,
  }
  const shared = { locale: panel, onClick: stay } as const
  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="flex flex-wrap gap-2.5">
        <ChatButton {...link} {...shared} tone="channel" />
        <ChatButton {...shared} channel="messenger" to="your.page" tone="channel" />
        <ChatButton {...shared} channel="instagram" to="your.page" tone="channel" />
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <ChatButton {...link} {...shared} />
        <ChatButton {...link} {...shared} variant="outline" />
        <ChatButton {...link} {...shared} variant="secondary" iconOnly />
      </div>
      <Output label={PANEL[panel].value}>{chatLink(link)}</Output>
    </div>
  )
}

function Output({
  label,
  empty,
  children,
}: {
  label: string
  empty?: string
  children: string
}) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-muted-foreground">
      <span>{label}</span>
      {children || !empty ? (
        <bdi
          dir="ltr"
          className="font-mono text-[0.9375rem] break-all text-foreground"
        >
          {children}
        </bdi>
      ) : (
        <span>{empty}</span>
      )}
    </p>
  )
}

function Try({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2 text-sm">{children}</div>
}

function TryButton({
  pressed,
  ...props
}: React.ComponentProps<"button"> & { pressed: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed || undefined}
      className="rounded-md border border-input px-2.5 py-1 hover:bg-muted aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
      {...props}
    />
  )
}

/** `wrap` is for commands: a cut command looks whole, so it goes on to a second, indented line. */
function Code({ children, wrap }: { children: string; wrap?: boolean }) {
  const t = useText()
  return (
    <div
      dir="ltr"
      className="flex items-start rounded-xl border bg-(--stage) font-mono text-[0.8125rem] leading-relaxed"
    >
      <pre
        tabIndex={0}
        aria-label={t.code}
        className="min-w-0 flex-1 overflow-x-auto rounded-xl p-5 outline-none focus-visible:ring-3"
      >
        {wrap
          ? children.split("\n").map((line) => (
              <span
                key={line}
                className="mt-2 block ps-6 -indent-6 [overflow-wrap:anywhere] whitespace-pre-wrap first:mt-0"
              >
                {line}
              </span>
            ))
          : children}
      </pre>
      <CopyIconButton
        value={children}
        label={t.copy}
        className="m-2.5"
      />
    </div>
  )
}

function CopyIconButton({
  value,
  label,
  className,
}: {
  value: string
  label: string
  className?: string
}) {
  const t = useText()
  const [copied, setCopied] = React.useState(false)
  const Icon = copied ? CheckIcon : CopyIcon
  return (
    <button
      type="button"
      aria-label={label}
      onClick={async () => {
        await navigator.clipboard.writeText(value)
        setCopied(true)
        setTimeout(() => setCopied(false), 1600)
      }}
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground",
        className
      )}
    >
      <Icon aria-hidden="true" className="size-4" />
      <span role="status" className="sr-only">
        {copied ? t.copied : ""}
      </span>
    </button>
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
      className="inline-flex size-10 items-center justify-center rounded-md hover:bg-muted"
    >
      <MoonIcon aria-hidden="true" className="size-5 dark:hidden" />
      <SunIcon aria-hidden="true" className="hidden size-5 dark:block" />
    </button>
  )
}
