"use client"

import { ChatButton } from "@/components/ui/chat-button"
import { ChatThread } from "@/components/ui/chat-thread"
import { OtpInput } from "@/components/ui/otp-input"
import { PhoneInput } from "@/components/ui/phone-input"
import { TemplatePreview } from "@/components/ui/template-preview"
import { WindowCountdown } from "@/components/ui/window-countdown"
import { VerifyPhone } from "@/components/verify-phone"
import { showPhone } from "@/lib/arab-phone"
import { toArabicDigits } from "@/lib/arabic-text"
import { chatLink } from "@/lib/chat-link"
import { formatMessage } from "@/lib/message-text"
import { checkTemplate } from "@/lib/whatsapp-template"

const template = {
  language: "ar",
  components: [{ type: "BODY", text: "أهلًا {{1}}، طلبك جاهز." }],
}

export default function App() {
  return (
    <main dir="rtl" lang="ar">
      <ChatThread
        locale="ar"
        messages={[
          { id: "1", kind: "in", at: "2026-12-26T14:31:00Z", text: "مرحبًا" },
        ]}
      />
      <TemplatePreview template={template} locale="ar" />
      <WindowCountdown lastMessageAt="2026-12-26T14:31:00Z" locale="ar" />
      <label>
        الهاتف
        <PhoneInput locale="ar" onValueChange={(e164) => console.log(e164)} />
      </label>
      <OtpInput aria-label="الرمز" onComplete={(code) => console.log(code)} />
      <VerifyPhone
        locale="ar"
        sendCode={async () => {}}
        checkCode={async (_, code) => code === "123456"}
      />
      <ChatButton to="01001234567" country="EG" locale="ar" />
      <p>
        <bdi dir="ltr">{showPhone("+201001234567")}</bdi> {toArabicDigits("12")}{" "}
        {chatLink({ channel: "messenger", to: "page" })}{" "}
        {formatMessage("*a*")} {checkTemplate(template).length}
      </p>
    </main>
  )
}
