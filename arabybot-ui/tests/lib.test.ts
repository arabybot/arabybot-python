import { describe, expect, it } from "vitest"

import { ARAB_COUNTRIES, readArabPhone, showPhone, spacePhone } from "@/lib/arab-phone"
import { digitsOnly, pluralOf, textDirection, toArabicDigits, toLatinDigits } from "@/lib/arabic-text"
import { chatLink } from "@/lib/chat-link"
import { checkTemplate, fillTemplate, templateExamples } from "@/lib/whatsapp-template"

describe("arabic-text", () => {
  it("reads Arabic and Persian digits", () => {
    expect(toLatinDigits("٠١٢٣٤٥٦٧٨٩ ۰۱۲۳۴۵۶۷۸۹")).toBe("0123456789 0123456789")
    expect(toArabicDigits("0123456789")).toBe("٠١٢٣٤٥٦٧٨٩")
    expect(digitsOnly("+٢٠ (100) 123-4567")).toBe("201001234567")
  })

  it("finds the direction by the first letter", () => {
    expect(textDirection("123 مرحبا hello")).toBe("rtl")
    expect(textDirection("* hello مرحبا")).toBe("ltr")
    expect(textDirection("123", "rtl")).toBe("rtl")
  })

  it("picks the Arabic plural", () => {
    const forms = { one: "يوم", two: "يومان", few: "{n} أيام", other: "{n} يومًا" }
    expect([1, 2, 3, 11].map((n) => pluralOf("ar", n, forms))).toEqual([
      "يوم", "يومان", "3 أيام", "11 يومًا",
    ])
  })
})

describe("arab-phone", () => {
  it("knows the 22 countries, and each example is a number there", () => {
    expect(ARAB_COUNTRIES).toHaveLength(22)
    for (const country of ARAB_COUNTRIES) {
      const phone = readArabPhone(country.example, country)
      expect(phone.problem, country.code).toBeNull()
      expect(phone.e164).toBe(`+${country.dial}${country.example}`)
      // The same number in full finds its own country from any other.
      const other = country.code === "EG" ? "SA" : "EG"
      expect(readArabPhone(phone.e164, other).country.code).toBe(country.code)
      expect(spacePhone(country.example, country).replaceAll(" ", "")).toBe(country.example)
    }
  })

  it.each([
    ["0100 123 4567", "EG", "+201001234567"],
    ["٠١٠٠١٢٣٤٥٦٧", "EG", "+201001234567"],
    ["1001234567", "EG", "+201001234567"],
    ["+20 010 0123 4567", "SA", "+201001234567"],
    ["00966512345678", "EG", "+966512345678"],
    ["966512345678", "EG", "+966512345678"],
    ["055 123 4567", "SA", "+966551234567"],
    ["03 123 456", "LB", "+9613123456"],
    ["20123456", "TN", "+21620123456"],
  ])("reads %s in %s", (text, country, e164) => {
    expect(readArabPhone(text, country).e164).toBe(e164)
  })

  it.each([
    ["", "empty", 10],
    ["0100123", "short", 4],
    ["010012345678", "long", 0],
    ["0900123456", "short", 1],
    ["09001234567", "prefix", 0],
    ["+44 7700 900123", "country", 10],
    ["+2", "short", 10],
  ])("says what is wrong with %s", (text, problem, missing) => {
    const phone = readArabPhone(text, "EG")
    expect(phone.problem).toBe(problem)
    expect(phone.missing).toBe(missing)
    expect(phone.e164).toBe("")
  })

  it("spaces a stored number for reading", () => {
    expect(showPhone("+201001234567")).toBe("+20 10 0123 4567")
    expect(showPhone("+9613123456")).toBe("+961 3 123 456")
    expect(showPhone("+447700900123")).toBe("+447700900123")
  })
})

describe("chat-link", () => {
  it("makes the three addresses", () => {
    expect(chatLink({ to: "٠١٠٠ ١٢٣ ٤٥٦٧", country: "EG", text: "أهلًا & سهلًا" })).toBe(
      `https://wa.me/201001234567?text=${encodeURIComponent("أهلًا & سهلًا")}`
    )
    expect(chatLink({ to: "+1 202 555 0143" })).toBe("https://wa.me/12025550143")
    expect(chatLink({ to: "+20 2 2345 6789" })).toBe("https://wa.me/20223456789")
    expect(chatLink({ channel: "messenger", to: "my.page", source: "footer" })).toBe(
      "https://m.me/my.page?ref=footer"
    )
    expect(chatLink({ channel: "instagram", to: "@my.shop" })).toBe("https://ig.me/m/my.shop")
  })

  it("gives nothing for what is not a number", () => {
    expect(chatLink({ to: "0100", country: "EG" })).toBe("")
  })
})

describe("whatsapp-template", () => {
  const body = (text: string) => ({ components: [{ type: "BODY", text }] })

  it("fills numbers, names and examples", () => {
    expect(fillTemplate("Hi {{1}}, {{ 2 }}.", ["Sara"], ["x", "bye"])).toEqual([
      { text: "Hi " }, { variable: "1", value: "Sara" }, { text: ", " },
      { variable: "2", value: "bye" }, { text: "." },
    ])
    expect(fillTemplate("{{name}}!", { name: "Sara" })[0]).toEqual({ variable: "name", value: "Sara" })
    expect(templateExamples({ type: "BODY", example: { body_text: [["a", "b"]] } })).toEqual(["a", "b"])
    expect(templateExamples({ type: "BODY", example: { body_text: ["a", "b"] } })).toEqual(["a", "b"])
    expect(
      templateExamples({ type: "BODY", example: { body_text_named_params: [{ param_name: "n", example: "v" }] } })
    ).toEqual({ n: "v" })
  })

  it("accepts a good template in either case", () => {
    expect(
      checkTemplate({
        components: [
          { type: "header", format: "text", text: "Order {{1}}" },
          { type: "body", text: "Hello {{1}}, see you at {{2}}." },
          { type: "buttons", buttons: [{ type: "URL", text: "Map" }, { type: "QUICK_REPLY", text: "Ok" }] },
        ],
      })
    ).toEqual([])
  })

  it.each([
    ["{{1}} is ready.", "starts_with_variable"],
    ["Ready, {{1}}", "ends_with_variable"],
    ["Hello {{1}} and {{3}}.", "not_sequential"],
    ["", "no_body"],
    ["ا".repeat(1025), "too_long"],
  ])("refuses the body %#", (text, code) => {
    expect(checkTemplate(body(text)).map((issue) => issue.code)).toEqual([code])
  })

  it("refuses mixed buttons, long labels and a footer with a variable", () => {
    const codes = checkTemplate({
      components: [
        { type: "BODY", text: "Hello." },
        { type: "FOOTER", text: "Shop {{1}}" },
        {
          type: "BUTTONS",
          buttons: [
            { type: "QUICK_REPLY", text: "a" },
            { type: "URL", text: "b".repeat(41) },
            { type: "QUICK_REPLY", text: "c" },
          ],
        },
      ],
    }).map((issue) => issue.code)
    expect(codes).toEqual(["too_long", "footer_variable", "buttons_mixed"])
  })
})
