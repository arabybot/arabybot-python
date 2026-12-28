import * as React from "react"

import { OtpInput, readCode } from "@/components/ui/otp-input"

const MESSAGE = "رمزك هو ٤٨٢٩١٣ وينتهي بعد ٥ دقائق."

export default function Demo() {
  const [code, setCode] = React.useState("482")

  return (
    <div className="flex min-h-[420px] w-full items-center justify-center bg-background p-6 text-foreground">
      <div className="grid w-full max-w-sm gap-7">
        <div className="grid gap-2">
          <label htmlFor="code" className="text-sm font-medium">
            Code from the message
          </label>
          <OtpInput id="code" groups={[3, 3]} value={code} onValueChange={setCode} />
        </div>
        <div dir="rtl" lang="ar" className="grid gap-2">
          <label htmlFor="code-ar" className="text-sm font-medium">
            رمز التحقق
          </label>
          <OtpInput id="code-ar" groups={[3, 3]} digits="arab" value={code} onValueChange={setCode} />
        </div>
        <div className="grid gap-3 border-t pt-4">
          <p dir="rtl" lang="ar" className="rounded-lg bg-muted px-3 py-2 text-sm">
            {MESSAGE}
          </p>
          <button
            type="button"
            onClick={() => setCode(readCode(MESSAGE, 6))}
            className="h-9 rounded-md border px-3 text-sm font-medium hover:bg-muted"
          >
            Paste the whole message
          </button>
        </div>
      </div>
    </div>
  )
}
