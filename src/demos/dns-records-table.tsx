import { DnsRecordsTable, type DnsRecord } from "@/components/ui/dns-records-table"

const records: DnsRecord[] = [
  { type: "A", name: "@", value: "203.0.113.10", ttl: 3600 },
  { type: "AAAA", name: "@", value: "2001:db8:4a::10", ttl: 3600 },
  { type: "CNAME", name: "www", value: "example.com", ttl: 3600 },
  { type: "MX", name: "@", value: "mail.example.com", ttl: 3600, priority: 10 },
  { type: "TXT", name: "@", value: "v=spf1 ip4:203.0.113.10 mx ~all", ttl: 3600 },
  { type: "TXT", name: "_dmarc", value: "v=DMARC1; p=quarantine; rua=mailto:dmarc@example.com", ttl: 3600 },
]

export default function Demo() {
  return (
    <div className="flex min-h-[560px] w-full items-center justify-center bg-background p-6 text-foreground">
      <div className="w-full max-w-3xl rounded-xl border bg-card p-5">
        <DnsRecordsTable domain="example.com" records={records} />
      </div>
    </div>
  )
}
