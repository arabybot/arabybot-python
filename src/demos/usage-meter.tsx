import { UsageMeter } from "@/components/ui/usage-meter"

const MB = 1024 ** 2
const GB = 1024 ** 3

export default function Demo() {
  return (
    <div className="flex min-h-[520px] w-full items-center justify-center bg-background p-6 text-foreground">
      <div className="grid w-full max-w-md gap-6 rounded-xl border bg-card p-5">
        <UsageMeter
          label="Disk"
          used={6.2 * GB}
          limit={10 * GB}
          parts={[
            { label: "Files", value: 3.9 * GB },
            { label: "Mail", value: 1.6 * GB },
            { label: "Databases", value: 716 * MB },
          ]}
        />
        <UsageMeter label="Mailboxes" unit="count" used={9} limit={10} />
        <UsageMeter label="Backups" used={5.3 * GB} limit={5 * GB} />
        <UsageMeter label="Traffic this month" used={148 * GB} limit={null} />
      </div>
    </div>
  )
}
