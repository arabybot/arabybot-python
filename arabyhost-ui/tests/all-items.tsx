"use client"

import { CodeBlock } from "@/components/ui/code-block"
import { CopyButton } from "@/components/ui/copy-button"
import { DnsRecordsTable } from "@/components/ui/dns-records-table"
import { DomainExpiryBadge } from "@/components/ui/domain-expiry-badge"
import { DomainSearch } from "@/components/ui/domain-search"
import { PlanComparison } from "@/components/ui/plan-comparison"
import { UsageMeter } from "@/components/ui/usage-meter"
import { DomainPanel } from "@/components/domain-panel"
import { toZoneFile, type DnsRecord } from "@/lib/dns-zone"
import { readDomain, showDomain } from "@/lib/domain-name"

const records: DnsRecord[] = [
  { type: "A", name: "@", value: "203.0.113.10", ttl: 3600 },
  { type: "MX", name: "@", value: "mail.example.com", priority: 10 },
]

export default function App() {
  return (
    <main dir="rtl" lang="ar">
      <DomainSearch
        locale="ar"
        tlds={["com", "net"]}
        check={async (domains) =>
          domains.map((domain) => ({ domain, status: "available" }))
        }
        onChoose={({ domain }) => console.log(domain)}
      />
      <DnsRecordsTable locale="ar" domain="example.com" records={records} />
      <DomainExpiryBadge expiresAt="2027-01-12" locale="ar" digits="arab" />
      <UsageMeter label="المساحة" used={6e9} limit={1e10} locale="ar" />
      <PlanComparison
        locale="ar"
        currency="EGP"
        features={[{ id: "disk", label: "المساحة" }]}
        plans={[
          {
            id: "small",
            name: "الصغيرة",
            price: { monthly: 140, yearly: 1200 },
            features: { disk: true },
          },
        ]}
      />
      <CodeBlock code="$ npm test" kind="terminal" locale="ar" />
      <CopyButton value="example.com" locale="ar" />
      <DomainPanel
        locale="ar"
        domain="example.com"
        expiresAt="2027-01-12"
        records={records}
      />
      <p>
        {toZoneFile(records, "example.com")} {showDomain("xn--pgbep1f.com")}{" "}
        {JSON.stringify(readDomain("متجر.com"))}
      </p>
    </main>
  )
}
