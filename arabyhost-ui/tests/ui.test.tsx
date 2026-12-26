import * as React from "react"
import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { CodeBlock } from "@/components/ui/code-block"
import { DnsRecordsTable } from "@/components/ui/dns-records-table"
import { DomainExpiryBadge } from "@/components/ui/domain-expiry-badge"
import { DomainSearch, type DomainResult } from "@/components/ui/domain-search"
import { PlanComparison } from "@/components/ui/plan-comparison"
import { UsageMeter } from "@/components/ui/usage-meter"
import { DomainPanel } from "@/components/domain-panel"

afterEach(cleanup)

const copied = async (press: () => Promise<void>) => {
  await press()
  return navigator.clipboard.readText()
}

describe("DomainSearch", () => {
  it("asks for the typed extension first, in punycode", async () => {
    const check = vi.fn(async (domains: string[]): Promise<DomainResult[]> => [
      { domain: domains[0], status: "taken" },
      { domain: domains[1], status: "available", price: "790 EGP" },
    ])
    const choose = vi.fn()
    render(<DomainSearch tlds={["com", "net", "org"]} check={check} onChoose={choose} />)
    const field = screen.getByLabelText<HTMLInputElement>("Domain name")
    await userEvent.type(field, "متجر.net")
    expect(field.dir).toBe("rtl")
    expect(screen.getByText("xn--pgbep1f.net")).toBeTruthy()
    await userEvent.keyboard("{Enter}")
    expect(check.mock.calls[0][0]).toEqual(["xn--pgbep1f.net", "xn--pgbep1f.com", "xn--pgbep1f.org"])
    const rows = await screen.findAllByRole("listitem")
    expect(rows.map((row) => row.dataset.status)).toEqual(["taken", "available", "unknown"])
    expect(rows[1].textContent).toContain("متجر.com")
    await userEvent.click(within(rows[1]).getByRole("button", { name: "Choose: متجر.com" }))
    expect(choose).toHaveBeenCalledWith({ domain: "xn--pgbep1f.com", status: "available", price: "790 EGP" })
  })

  it("explains instead of asking when the name cannot be one", async () => {
    const check = vi.fn()
    render(<DomainSearch locale="ar" tlds={["com"]} check={check} />)
    await userEvent.type(screen.getByLabelText("اسم النطاق"), "متجرshop{Enter}")
    expect(screen.getByText("لا تجتمع الحروف العربية واللاتينية في اسم واحد.")).toBeTruthy()
    expect(check).not.toHaveBeenCalled()
  })

  it("aborts the first search when a second one starts", async () => {
    const signals: AbortSignal[] = []
    const check = (domains: string[], signal: AbortSignal) => {
      signals.push(signal)
      return signals.length === 1
        ? new Promise<DomainResult[]>(() => {})
        : Promise.resolve(domains.map((domain) => ({ domain, status: "available" as const })))
    }
    render(<DomainSearch tlds={["com"]} check={check} defaultValue="first" />)
    await userEvent.click(screen.getByRole("button", { name: "Search" }))
    await userEvent.click(screen.getByRole("button", { name: "Search" }))
    expect(signals.map((signal) => signal.aborted)).toEqual([true, false])
    expect(await screen.findByText("Available")).toBeTruthy()
  })

  it("says so when the check fails", async () => {
    render(<DomainSearch tlds={["com"]} defaultValue="shop" check={() => Promise.reject(new Error())} />)
    await userEvent.click(screen.getByRole("button", { name: "Search" }))
    expect(await screen.findByText("The names could not be checked. Try again.")).toBeTruthy()
  })
})

describe("DnsRecordsTable", () => {
  const records = [
    { type: "A", name: "@", value: "203.0.113.10", ttl: 3600 },
    { type: "MX", name: "@", value: "mail.example.com", priority: 10, ttl: 3600 },
    { type: "TXT", name: "@", value: "v=spf1 mx ~all", ttl: 3600 },
  ]

  it("stays left to right, filters by type and copies what is shown", async () => {
    userEvent.setup()
    render(<DnsRecordsTable locale="ar" domain="example.com" records={records} filter />)
    expect(screen.getByRole("table").getAttribute("dir")).toBe("ltr")
    expect(screen.getByText("SPF")).toBeTruthy()
    await userEvent.click(screen.getByRole("button", { name: "MX" }))
    expect(screen.getAllByRole("row")).toHaveLength(2)
    expect(await copied(() => userEvent.click(screen.getByRole("button", { name: "نسخ كملف Zone" })))).toBe(
      "$ORIGIN example.com.\n@\t3600\tIN\tMX\t10\tmail.example.com.\n"
    )
    expect(await copied(() => userEvent.click(screen.getByRole("button", { name: "نسخ قيمة MX @" })))).toBe(
      "mail.example.com"
    )
  })

  it("says when there are none", () => {
    render(<DnsRecordsTable records={[]} />)
    expect(screen.getByText("No records yet.")).toBeTruthy()
  })
})

describe("DomainExpiryBadge", () => {
  it.each([
    ["2028-03-14", {}, "fine", "Valid until March 14, 2028"],
    ["2027-01-19", { autoRenew: true }, "renews", "Renews in 24 days"],
    ["2027-01-12", {}, "soon", "Expires in 17 days"],
    ["2026-12-27", {}, "urgent", "Expires tomorrow"],
    ["2026-12-15", {}, "expired", "Expired 11 days ago"],
    ["2026-12-29", { locale: "ar", digits: "arab" }, "urgent", "ينتهي خلال ٣ أيام"],
  ] as const)("%s", (date, props, state, text) => {
    const { container } = render(
      <DomainExpiryBadge expiresAt={date} now="2026-12-26T09:00:00Z" timeZone="UTC" {...props} />
    )
    expect(container.querySelector("time")!.dataset.state).toBe(state)
    expect(container.textContent).toBe(text)
  })
})

describe("UsageMeter", () => {
  it("speaks the numbers and the state", () => {
    const { container } = render(<UsageMeter label="Mailboxes" unit="count" used={9} limit={10} />)
    const meter = screen.getByRole("meter", { name: "Mailboxes" })
    expect(meter.getAttribute("aria-valuetext")).toBe("9 of 10. 1 left")
    expect((container.firstChild as HTMLElement).dataset.state).toBe("warn")
  })

  it("has no bar without a limit, and says how far over it went", () => {
    render(<UsageMeter label="Traffic" used={5} unit="count" />)
    expect(screen.queryByRole("meter")).toBeNull()
    render(<UsageMeter label="Backups" used={12} limit={10} unit="count" />)
    expect(screen.getByText("2 over the limit")).toBeTruthy()
  })
})

describe("PlanComparison", () => {
  it("shows what is charged and works the saving out", async () => {
    const choose = vi.fn()
    render(
      <PlanComparison
        currency="USD"
        features={[{ id: "ssh", label: "SSH" }]}
        plans={[
          { id: "a", name: "Small", price: { monthly: 10, yearly: 90 }, features: { ssh: false } },
          { id: "b", name: "Large", price: { monthly: 20, yearly: 240 }, features: { ssh: true } },
        ]}
        onChoose={choose}
      />
    )
    expect(screen.getByText("$90")).toBeTruthy()
    expect(screen.getByText("$7.50 a month, paid once a year")).toBeTruthy()
    // Only the first plan is cheaper by the year.
    expect(screen.getAllByText(/less than paying monthly/).map((one) => one.textContent)).toEqual([
      "25% less than paying monthly",
    ])
    await userEvent.click(screen.getByLabelText("Monthly"))
    expect(screen.getByText("$10")).toBeTruthy()
    await userEvent.click(screen.getByRole("button", { name: "Choose: Large" }))
    expect(choose).toHaveBeenCalledWith("b", "monthly")
  })
})

describe("CodeBlock", () => {
  it("copies the commands of a terminal without prompt and output", async () => {
    userEvent.setup()
    render(<CodeBlock kind="terminal" code={"$ npm test\nok 12\n$ rsync -a \\\n  a b\nsent"} />)
    expect(await copied(() => userEvent.click(screen.getByRole("button")))).toBe(
      "npm test\nrsync -a \\\n  a b"
    )
  })

  it("draws hidden direction characters", () => {
    const { container } = render(<CodeBlock code={"a \u202E b\u2066"} />)
    expect([...container.querySelectorAll("mark")].map((one) => one.dataset.code)).toEqual(["U+202E", "U+2066"])
    expect(screen.getByRole("note").textContent).toContain("Hidden direction characters: 2.")
  })
})

describe("DomainPanel", () => {
  it("shows an encoded name in letters", () => {
    render(
      <DomainPanel domain="xn--pgbep1f.com" expiresAt="2027-01-12" now="2026-12-26" records={[]} />
    )
    expect(screen.getByRole("heading", { name: "متجر.com" })).toBeTruthy()
    expect(screen.getByRole("region", { name: "متجر.com" })).toBeTruthy()
  })
})
