import { WindowCountdown } from "@/components/ui/window-countdown"

const now = "2026-12-26T14:50:00Z"
const hoursAgo = (hours: number) => Date.parse(now) - hours * 60 * 60 * 1000

export default function Demo() {
  return (
    <div className="flex min-h-[480px] w-full items-center justify-center bg-background p-6 text-foreground">
      <div className="grid w-full max-w-md gap-4">
        <WindowCountdown lastMessageAt={hoursAgo(5.6)} now={now} timeZone="Africa/Cairo" />
        <div dir="rtl" lang="ar">
          <WindowCountdown lastMessageAt={hoursAgo(21.5)} now={now} timeZone="Africa/Cairo" locale="ar" digits="arab" />
        </div>
        <WindowCountdown lastMessageAt={hoursAgo(30)} now={now} timeZone="Africa/Cairo" />
      </div>
    </div>
  )
}
