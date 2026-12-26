import { describe, expect, it } from "vitest"

import { recordPurpose, toZoneFile, toZoneLine } from "@/lib/dns-zone"
import { decodeLabel, encodeDomain, readDomain, showDomain } from "@/lib/domain-name"
import { formatBytes } from "@/components/ui/usage-meter"

describe("domain-name", () => {
  it.each([
    ["متجر الورد", "متجر-الورد", "", "xn----zmchirjc5md0b"],
    ["https://www.متجر.com/path?x=1", "متجر", "com", "xn--pgbep1f"],
    ["مَتْجَرٌ", "متجر", "", "xn--pgbep1f"],
    ["متـــجر", "متجر", "", "xn--pgbep1f"],
    ["xn--pgbep1f.com", "متجر", "com", "xn--pgbep1f"],
    ["shop.example.co.uk", "example", "co.uk", "example"],
    ["North Star.STORE", "north-star", "store", "north-star"],
    ["٢٠٢٦", "2026", "", "2026"],
    ["www.example.com.", "example", "com", "example"],
  ])("reads %s", (text, label, tld, ascii) => {
    const name = readDomain(text, ["com", "co.uk"])
    expect(name).toEqual({ label, tld, ascii, idn: ascii !== label, problem: null })
  })

  it.each([
    [" ", "empty"],
    ["a!b", "characters"],
    ["-shop", "hyphen"],
    ["متجرshop", "mixed"],
    ["a".repeat(64), "long"],
  ])("refuses %s", (text, problem) => {
    expect(readDomain(text).problem).toBe(problem)
  })

  it("goes to punycode and back", () => {
    for (const word of ["متجر", "ورد-القاهرة", "étoile-du-nord", "مصر", "例え"]) {
      expect(showDomain(encodeDomain(`${word}.com`))).toBe(`${word}.com`)
    }
    expect(decodeLabel("xn--!!!")).toBe("xn--!!!")
    expect(showDomain("example.com")).toBe("example.com")
  })
})

describe("dns-zone", () => {
  it("writes lines a DNS host can import", () => {
    expect(toZoneLine({ type: "a", name: "@", value: "203.0.113.10", ttl: 3600 })).toBe(
      "@\t3600\tIN\tA\t203.0.113.10"
    )
    expect(toZoneLine({ type: "MX", name: "@", value: "mail.example.com", priority: 10 })).toBe(
      "@\tIN\tMX\t10\tmail.example.com."
    )
    expect(toZoneLine({ type: "CNAME", name: "www", value: "@" })).toBe("www\tIN\tCNAME\t@")
    expect(toZoneLine({ type: "TXT", name: "@", value: 'say "hi"' })).toBe('@\tIN\tTXT\t"say \\"hi\\""')
  })

  it("cuts long text at 255 bytes", () => {
    const line = toZoneLine({ type: "TXT", name: "k", value: "a".repeat(300) })
    expect(line.match(/"a+"/g)!.map((part) => part.length - 2)).toEqual([255, 45])
  })

  it("starts with the domain", () => {
    expect(toZoneFile([{ type: "A", name: "@", value: "203.0.113.1" }], "example.com")).toBe(
      "$ORIGIN example.com.\n@\tIN\tA\t203.0.113.1\n"
    )
  })

  it("knows what a TXT is for", () => {
    const txt = (name: string, value: string) => recordPurpose({ type: "TXT", name, value })
    expect(txt("@", "v=spf1 mx ~all")).toBe("SPF")
    expect(txt("mail._domainkey", "k=rsa; p=MIIB")).toBe("DKIM")
    expect(txt("_dmarc", "v=DMARC1; p=none")).toBe("DMARC")
    expect(txt("@", "hello")).toBeNull()
  })
})

describe("formatBytes", () => {
  it("writes sizes in the language", () => {
    expect(formatBytes(6657199309, "en")).toBe("6.2 GB")
    expect(formatBytes(6657199309, "fr").replace(/\s/g, " ")).toBe("6,2 Go")
    expect(formatBytes(0, "en")).toBe("0 byte")
    expect(formatBytes(1e12, "en", 1000)).toBe("1 TB")
  })
})
