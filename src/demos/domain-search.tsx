import * as React from "react"

import { DomainSearch, type DomainResult } from "@/components/ui/domain-search"

const PRICE: Record<string, string> = { net: "$14.90", store: "$4.90", org: "$12.90" }

/** Stands in for your own check with a registrar or RDAP. */
async function check(domains: string[], signal: AbortSignal): Promise<DomainResult[]> {
  await new Promise((done) => setTimeout(done, 600))
  if (signal.aborted) return []
  return domains.map((domain) => {
    const price = PRICE[domain.slice(domain.lastIndexOf(".") + 1)]
    return price ? { domain, status: "available", price } : { domain, status: "taken" }
  })
}

export default function Demo() {
  const box = React.useRef<HTMLDivElement>(null)

  // Search once by itself, so that there is something to look at.
  React.useEffect(() => {
    box.current?.querySelectorAll("form").forEach((form) => form.requestSubmit())
  }, [])

  return (
    <div className="flex min-h-[560px] w-full items-center justify-center bg-background p-6 text-foreground">
      <div ref={box} className="grid w-full max-w-4xl items-start gap-6 md:grid-cols-2">
        <div className="rounded-xl border bg-card p-5">
          <DomainSearch defaultValue="north star" tlds={["com", "net", "store", "org"]} check={check} onChoose={() => {}} />
        </div>
        <div dir="rtl" lang="ar" className="rounded-xl border bg-card p-5">
          <DomainSearch locale="ar" defaultValue="متجر الورد" tlds={["com", "net", "store", "org"]} check={check} onChoose={() => {}} />
        </div>
      </div>
    </div>
  )
}
