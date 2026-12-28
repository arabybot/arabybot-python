import * as React from "react"

import { TemplatePreview, type TemplatePreviewProps } from "@/components/ui/template-preview"

const ready: TemplatePreviewProps["template"] = {
  name: "order_ready",
  language: "en",
  category: "UTILITY",
  components: [
    { type: "HEADER", format: "TEXT", text: "Order {{1}} is ready", example: { header_text: ["1024-88"] } },
    {
      type: "BODY",
      text: "Hello {{1}}, your order is packed.\nCollect it from *{{2}}* before {{3}}. Bring this message with you.",
      example: { body_text: [["Salma", "Maadi, Road 9", "8 pm"]] },
    },
    { type: "FOOTER", text: "Reply STOP to get no more updates" },
    {
      type: "BUTTONS",
      buttons: [
        { type: "QUICK_REPLY", text: "I am on my way" },
        { type: "QUICK_REPLY", text: "Another day" },
        { type: "URL", text: "Show on the map", url: "https://shop.example/map" },
      ],
    },
  ],
}

const refused: TemplatePreviewProps["template"] = {
  language: "en",
  components: [
    { type: "HEADER", format: "IMAGE" },
    { type: "BODY", text: "{{1}}, your order is packed. Collect it from {{3}}" },
    { type: "FOOTER", text: "Order {{1}}" },
    {
      type: "BUTTONS",
      buttons: [
        { type: "QUICK_REPLY", text: "Buy again" },
        { type: "URL", text: "Our shop", url: "https://shop.example" },
        { type: "QUICK_REPLY", text: "Rate us" },
      ],
    },
  ],
}

export default function Demo() {
  const [bad, setBad] = React.useState(false)

  return (
    <div className="flex min-h-[620px] w-full items-center justify-center bg-background p-6 text-foreground">
      <div className="grid w-full max-w-sm gap-4">
        <div className="flex gap-1 justify-self-center rounded-lg bg-muted p-1 text-sm">
          {[false, true].map((one) => (
            <button
              key={String(one)}
              type="button"
              aria-pressed={bad === one}
              onClick={() => setBad(one)}
              className="rounded-md px-3 py-1 text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs"
            >
              {one ? "Refused" : "Ready to send"}
            </button>
          ))}
        </div>
        <TemplatePreview key={String(bad)} template={bad ? refused : ready} />
      </div>
    </div>
  )
}
