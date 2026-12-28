import { ChatThread, type ChatMessage } from "@/components/ui/chat-thread"

const messages: ChatMessage[] = [
  { id: "1", kind: "in", author: "Salma", at: "2026-12-25T18:12:00Z", text: "Hi, is the *grey* one still there in size 40?" },
  { id: "2", kind: "out", bot: true, author: "Shop", status: "read", at: "2026-12-25T18:12:00Z", text: "Yes, two pairs left. Shall I keep one for you until tomorrow?" },
  {
    id: "3",
    kind: "in",
    author: "Salma",
    at: "2026-12-26T14:31:00Z",
    text: "نعم من فضلك، ورقمي +20 100 123 4567",
    quote: { author: "Shop", text: "Yes, two pairs left." },
  },
  { id: "4", kind: "note", author: "Omar", at: "2026-12-26T14:33:00Z", text: "Paid before, no need for a deposit." },
  { id: "5", kind: "out", author: "Omar", status: "delivered", at: "2026-12-26T14:35:00Z", text: "Done. Order 1024-88 is waiting for you." },
  { id: "6", kind: "out", author: "Omar", status: "delivered", at: "2026-12-26T14:36:00Z", text: "Pay here: https://shop.example/pay/1024-88" },
]

export default function Demo() {
  return (
    <div className="flex min-h-[640px] w-full items-center justify-center bg-background p-6 text-foreground">
      <div className="w-full max-w-lg rounded-xl border bg-card p-4">
        <ChatThread messages={messages} now="2026-12-26T14:50:00Z" timeZone="Africa/Cairo" />
      </div>
    </div>
  )
}
