import * as React from "react"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ChatButton } from "@/components/ui/chat-button"
import { ChatThread } from "@/components/ui/chat-thread"
import { OtpInput, readCode } from "@/components/ui/otp-input"
import { PhoneInput } from "@/components/ui/phone-input"
import { TemplatePreview } from "@/components/ui/template-preview"
import { WindowCountdown } from "@/components/ui/window-countdown"
import { VerifyPhone } from "@/components/verify-phone"
import { formatMessage } from "@/lib/message-text"

afterEach(cleanup)

const html = (node: React.ReactNode) => {
  const { container } = render(<div>{node}</div>)
  return (container.firstChild as HTMLElement).innerHTML
}

describe("formatMessage", () => {
  it("formats as WhatsApp does", () => {
    expect(html(formatMessage("*a* _b_ ~c~ `d`"))).toBe(
      '<strong class="font-semibold">a</strong> <em>b</em> <s>c</s> <code dir="auto" class="font-mono text-[0.92em]">d</code>'
    )
    expect(html(formatMessage("2*3*4 and snake_case_name"))).toBe("2*3*4 and snake_case_name")
    expect(html(formatMessage("*bold _and italic_*"))).toContain("bold <em>and italic</em></strong>")
  })

  it("keeps numbers and links in order", () => {
    expect(html(formatMessage("اتصل على +20 100 123 4567، شكرًا"))).toBe(
      'اتصل على <bdi dir="ltr" class="whitespace-nowrap">+20 100 123 4567</bdi>، شكرًا'
    )
    expect(html(formatMessage("شاهد https://a.example/x?y=1."))).toMatch(
      /href="https:\/\/a\.example\/x\?y=1"[^>]*>https:\/\/a\.example\/x\?y=1<\/a>\.$/
    )
    expect(html(formatMessage("javascript:alert(1)"))).toBe("javascript:alert(1)")
  })
})

describe("PhoneInput", () => {
  function Field(props: Partial<React.ComponentProps<typeof PhoneInput>>) {
    const [value, setValue] = React.useState("")
    return (
      <form data-testid="form">
        <label htmlFor="p">Phone</label>
        <PhoneInput id="p" name="phone" value={value} onValueChange={setValue} {...props} />
        <output>{value}</output>
        <button type="button" onClick={() => setValue("")}>clear</button>
      </form>
    )
  }
  const sent = () => new FormData(screen.getByTestId<HTMLFormElement>("form")).get("phone")

  it("gives E.164 and spaces the number while typing", async () => {
    render(<Field />)
    const field = screen.getByLabelText<HTMLInputElement>("Phone")
    await userEvent.type(field, "٠١٠٠١٢٣٤٥٦٧")
    expect(field.value).toBe("010 0123 4567")
    expect(screen.getByRole("status").textContent).toBe("+201001234567")
    expect(sent()).toBe("+201001234567")
    expect(field.closest("[dir]")?.getAttribute("dir")).toBe("ltr")
  })

  it("changes the country with a pasted number", async () => {
    render(<Field />)
    const field = screen.getByLabelText<HTMLInputElement>("Phone")
    await userEvent.click(field)
    await userEvent.paste("+966 51 234 5678")
    expect(field.value).toBe("51 234 5678")
    expect(screen.getByLabelText<HTMLSelectElement>("Country").value).toBe("SA")
    expect(sent()).toBe("+966512345678")
  })

  it("keeps a half typed number, and clears with its value", async () => {
    render(<Field />)
    const field = screen.getByLabelText<HTMLInputElement>("Phone")
    await userEvent.type(field, "0100")
    expect(field.value).toBe("010 0")
    expect(sent()).toBe("")
    await userEvent.type(field, "1234567")
    await userEvent.click(screen.getByText("clear"))
    expect(field.value).toBe("")
  })

  it("keeps the caret where a digit was put in", async () => {
    render(<Field />)
    const field = screen.getByLabelText<HTMLInputElement>("Phone")
    await userEvent.type(field, "10 0124567")
    field.setSelectionRange(5, 5)
    await userEvent.type(field, "3", { initialSelectionStart: 6, initialSelectionEnd: 6 })
    expect(field.value).toBe("10 0123 4567")
    expect(field.selectionStart).toBe(7)
  })

  it("says what is missing in the language of the page, after leaving", async () => {
    render(<Field locale="ar" />)
    const field = screen.getByLabelText("Phone")
    await userEvent.type(field, "01001234")
    expect(field.getAttribute("aria-invalid")).toBeNull()
    await userEvent.tab()
    expect(screen.getByText("ينقص الرقم 3 خانات.")).toBeTruthy()
    expect(field.getAttribute("aria-invalid")).toBe("true")
  })

  it("offers only the countries it is given", () => {
    render(<Field countries={["SA", "AE"]} defaultCountry="AE" />)
    const list = screen.getByLabelText<HTMLSelectElement>("Country")
    expect([...list.options].map((option) => option.value)).toEqual(["SA", "AE"])
    expect(list.value).toBe("AE")
  })
})

describe("OtpInput", () => {
  it("finds a code in what is pasted", () => {
    expect(readCode("482-913", 6)).toBe("482913")
    expect(readCode("رمزك هو ٤٨٢٩١٣ وينتهي بعد ٥ دقائق", 6)).toBe("482913")
    expect(readCode("Order 88, code 482913, 5 minutes", 6)).toBe("482913")
    expect(readCode("48", 6)).toBe("48")
  })

  it("takes Arabic digits and finishes once", async () => {
    const done = vi.fn()
    render(<OtpInput aria-label="Code" length={4} digits="arab" onComplete={done} />)
    const field = screen.getByLabelText<HTMLInputElement>("Code")
    await userEvent.type(field, "٤٨x٢٩١")
    expect(field.value).toBe("4829")
    expect(done.mock.calls).toEqual([["4829"]])
    expect(field.parentElement!.textContent).toBe("٤٨٢٩")
    await userEvent.keyboard("{Backspace}")
    expect(field.value).toBe("482")
  })

  it("takes a pasted message", () => {
    render(<OtpInput aria-label="Code" />)
    const field = screen.getByLabelText<HTMLInputElement>("Code")
    fireEvent.paste(field, { clipboardData: { getData: () => "Your code is 482 913." } })
    expect(field.value).toBe("482913")
  })
})

describe("ChatThread", () => {
  it("groups turns, names days and says the status in words", () => {
    render(
      <ChatThread
        locale="ar"
        timeZone="Africa/Cairo"
        now="2026-12-26T15:00:00Z"
        messages={[
          { id: "1", kind: "in", author: "سلمى", at: "2026-12-25T18:00:00Z", text: "مرحبًا" },
          { id: "2", kind: "out", author: "عمر", bot: true, status: "read", at: "2026-12-26T14:00:00Z", text: "Hello" },
          { id: "3", kind: "note", author: "عمر", at: "2026-12-26T14:01:00Z", text: "عميل قديم" },
        ]}
      />
    )
    expect(screen.getByRole("log").getAttribute("aria-label")).toBe("المحادثة")
    expect(screen.getByText("أمس")).toBeTruthy()
    expect(screen.getByText("اليوم")).toBeTruthy()
    expect(screen.getByText("قُرئت")).toBeTruthy()
    expect(screen.getByText("ملاحظة للفريق")).toBeTruthy()
    expect(screen.getByText("Hello").getAttribute("dir")).toBe("auto")
  })
})

describe("TemplatePreview", () => {
  const template = {
    language: "ar",
    components: [
      { type: "BODY", text: "أهلًا *{{1}}، طلبك {{2}}* جاهز.", example: { body_text: [["سلمى", "1024"]] } },
      { type: "BUTTONS", buttons: ["أ", "ب", "ج", "د"].map((text) => ({ type: "QUICK_REPLY", text })) },
    ],
  }

  it("fills the variables inside bold text, in the direction of the language", () => {
    const { container } = render(<TemplatePreview template={template} values={{ body: ["Sara"] }} />)
    expect(container.querySelector("strong")!.textContent).toBe("Sara، طلبك 1024")
    expect(container.querySelector("[lang=ar]")!.getAttribute("dir")).toBe("rtl")
    expect(container.querySelector("bdi")!.dataset.variable).toBe("1")
  })

  it("shows what has no value, and folds more than three buttons", () => {
    render(<TemplatePreview template={template} hideExamples />)
    expect(screen.getByText("{{1}}").getAttribute("title")).toBe("no value for 1")
    expect(screen.getByText("See all options")).toBeTruthy()
    expect(screen.queryByText("ج")).toBeNull()
  })

  it("lists what would be refused", () => {
    render(<TemplatePreview template={{ components: [{ type: "BODY", text: "{{1}} hi" }] }} />)
    expect(screen.getByText("The body starts with a variable. Put a word before it.")).toBeTruthy()
  })
})

describe("WindowCountdown", () => {
  const last = "2026-12-26T09:00:00Z"
  it("counts down, warns and closes", () => {
    const { container, rerender } = render(
      <WindowCountdown lastMessageAt={last} now="2026-12-26T13:47:27Z" timeZone="UTC" />
    )
    const state = () => (container.firstChild as HTMLElement).dataset.state
    expect(screen.getByText("19:12:33")).toBeTruthy()
    expect(screen.getByRole("timer").getAttribute("aria-label")).toBe("19 hours, 13 minutes")
    expect(state()).toBe("open")
    rerender(<WindowCountdown lastMessageAt={last} now="2026-12-27T08:00:00Z" />)
    expect(state()).toBe("soon")
    rerender(<WindowCountdown lastMessageAt={last} now="2026-12-27T09:00:00Z" />)
    expect(state()).toBe("closed")
  })

  it("tells once when it closes", () => {
    vi.useFakeTimers({ now: Date.parse("2026-12-27T08:59:58Z") })
    const closed = vi.fn()
    render(<WindowCountdown lastMessageAt={last} onClose={closed} />)
    React.act(() => vi.advanceTimersByTime(5000))
    expect(closed).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })
})

describe("ChatButton", () => {
  it("opens the chat, and is not a link without a number", () => {
    const { rerender } = render(<ChatButton to="01001234567" country="EG" locale="ar" />)
    expect(screen.getByRole("link", { name: "راسلنا على واتساب" }).getAttribute("href")).toBe(
      "https://wa.me/201001234567"
    )
    rerender(<ChatButton to="123" />)
    expect(screen.queryByRole("link")).toBeNull()
  })
})

describe("VerifyPhone", () => {
  it("goes from number to code to done", async () => {
    const sendCode = vi.fn(async () => {})
    const verified = vi.fn()
    render(
      <VerifyPhone
        sendCode={sendCode}
        checkCode={async (_, code) => code === "246810"}
        onVerified={verified}
      />
    )
    const send = screen.getByRole<HTMLButtonElement>("button", { name: "Send the code" })
    expect(send.disabled).toBe(true)
    await userEvent.type(screen.getByLabelText("Mobile number"), "01001234567")
    await userEvent.click(send)
    expect(sendCode).toHaveBeenCalledWith("+201001234567")
    const code = await screen.findByLabelText("Code")
    expect(screen.getByText("+20 10 0123 4567")).toBeTruthy()
    await userEvent.type(code, "111111")
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("not the code"))
    await userEvent.clear(code)
    await userEvent.type(code, "246810")
    await screen.findByText("Number confirmed")
    expect(verified).toHaveBeenCalledWith("+201001234567")
  })
})
