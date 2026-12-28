import * as React from "react"

import { PhoneInput } from "@/components/ui/phone-input"

const SAMPLES = ["01001234567", "٠١٠٠١٢٣٤٥٦٧", "00966512345678", "+971 50 123 4567"]

export default function Demo() {
  const [sample, setSample] = React.useState(SAMPLES[0])
  const [value, setValue] = React.useState("")

  return (
    <div className="flex min-h-[420px] w-full items-center justify-center bg-background p-6 text-foreground">
      <div className="grid w-full max-w-md gap-6">
        <div className="grid gap-2">
          <label htmlFor="mobile" className="text-sm font-medium">
            Mobile number
          </label>
          <PhoneInput key={sample} id="mobile" defaultValue={sample} onValueChange={setValue} />
        </div>
        <div dir="rtl" lang="ar" className="grid gap-2">
          <label htmlFor="mobile-ar" className="text-sm font-medium">
            رقم المحمول
          </label>
          <PhoneInput key={sample} id="mobile-ar" locale="ar" defaultValue={sample} />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t pt-4 text-xs text-muted-foreground">
          <span>Paste one:</span>
          {SAMPLES.map((one) => (
            <button
              key={one}
              type="button"
              dir="ltr"
              aria-pressed={one === sample}
              onClick={() => setSample(one)}
              className="rounded-md border px-2 py-1 tabular-nums hover:bg-muted aria-pressed:border-foreground aria-pressed:text-foreground"
            >
              {one}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Value: <code className="text-foreground">{value || "empty until the number is complete"}</code>
        </p>
      </div>
    </div>
  )
}
