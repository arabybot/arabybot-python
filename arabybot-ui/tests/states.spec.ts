import { expect, test } from "@playwright/test"

const SHOTS = process.env.SHOTS ?? "test-results/shots"

test("fields work by keyboard, in Arabic", async ({ page }) => {
  await page.goto("/ui/ar/")
  await page.waitForLoadState("networkidle")

  const phone = page.locator("#phone-input [data-panel=rtl]")
  await phone.getByLabel("رقم المحمول").fill("")
  await phone.getByLabel("رقم المحمول").pressSequentially("٠١٠٠١٢٣")
  await page.keyboard.press("Tab")
  await expect(phone.getByText("ينقص الرقم 4 خانات.")).toBeVisible()
  await phone.screenshot({ path: `${SHOTS}/state-phone-ar.png` })
  await phone.getByLabel("الدولة").selectOption("SA")
  await expect(phone.getByLabel("رقم المحمول")).toHaveAttribute("placeholder", "51 234 5678")

  const otp = page.locator("#otp-input [data-panel=rtl]")
  await otp.getByRole("button", { name: "الصقها" }).click()
  await expect(otp.getByLabel("رمز التحقق")).toHaveValue("482913")
  await otp.getByLabel("رمز التحقق").focus()
  await otp.screenshot({ path: `${SHOTS}/state-otp-ar.png` })

  const template = page.locator("#template-preview")
  for (const name of ["ltr", "rtl"]) {
    await template.locator(`[data-panel=${name}]`).getByRole("button", { name: "قالب فيه أخطاء" }).click()
  }
  await expect(template.getByText("سترفض ميتا هذا القالب")).toBeVisible()
  await template.screenshot({ path: `${SHOTS}/state-template-ar.png` })
})

test("a number is verified from start to end", async ({ page }) => {
  await page.goto("/ui/")
  await page.waitForLoadState("networkidle")
  const stage = page.locator("#verify-phone")
  const left = stage.locator("[data-panel=ltr]")
  const right = stage.locator("[data-panel=rtl]")
  for (const [half, field, send] of [
    [left, "Mobile number", "Send the code"],
    [right, "رقم المحمول", "أرسل الرمز"],
  ] as const) {
    await half.getByLabel(field).fill("01001234567")
    await half.getByRole("button", { name: send }).click()
  }
  await expect(left.getByText("+20 10 0123 4567")).toBeVisible()
  await right.getByLabel("الرمز", { exact: true }).pressSequentially("١١١١١١")
  await expect(right.getByText("هذا ليس الرمز. راجع آخر رسالة.")).toBeVisible()
  await stage.screenshot({ path: `${SHOTS}/state-verify-en.png` })
  await left.getByLabel("Code", { exact: true }).fill("246810")
  await expect(left.getByText("Number confirmed")).toBeVisible()
})

test("French, and the theme button", async ({ page }) => {
  await page.goto("/ui/")
  await page.waitForLoadState("networkidle")
  const thread = page.locator("#chat-thread")
  await thread.getByRole("button", { name: "Français" }).click()
  await expect(thread.getByText("Note d’équipe")).toBeVisible()
  await thread.screenshot({ path: `${SHOTS}/state-thread-fr.png` })
  await page.getByRole("button", { name: "Light or dark" }).click()
  await expect(page.locator("html")).toHaveClass(/dark/)
})

test("pictures for sharing", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 630 })
  for (const [lang, path] of [["en", "/ui/"], ["ar", "/ui/ar/"]]) {
    await page.goto(path)
    await page.waitForLoadState("networkidle")
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `${SHOTS}/og-${lang}.png` })
  }
})
