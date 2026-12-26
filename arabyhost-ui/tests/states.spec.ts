import { expect, test } from "@playwright/test"

const SHOTS = process.env.SHOTS ?? "test-results/shots"

test("a domain is searched in Arabic", async ({ page }) => {
  await page.goto("/ui/ar/")
  await page.waitForLoadState("networkidle")
  const search = page.locator("#domain-search [data-panel=rtl]")
  await expect(search.getByText("متاح").first()).toBeVisible()
  const field = search.getByLabel("اسم النطاق")
  await field.fill("متجر shop")
  await field.press("Enter")
  await expect(search.getByText("لا تجتمع الحروف العربية واللاتينية في اسم واحد.")).toBeVisible()
  await search.screenshot({ path: `${SHOTS}/state-search-ar.png` })
})

test("records are filtered, and a value is copied", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto("/ui/")
  await page.waitForLoadState("networkidle")
  const table = page.locator("#dns-records-table [data-panel=rtl]")
  await table.getByRole("button", { name: "TXT", exact: true }).click()
  await table.getByRole("button", { name: "نسخ قيمة TXT _dmarc" }).click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("v=DMARC1")
  await table.screenshot({ path: `${SHOTS}/state-dns-ar.png` })
})

test("plans change with the keyboard, and French fits", async ({ page }) => {
  await page.goto("/ui/")
  await page.waitForLoadState("networkidle")
  const plans = page.locator("#plan-comparison")
  await plans.getByRole("button", { name: "Français" }).click()
  await plans.getByLabel("Annuel").focus()
  await page.keyboard.press("ArrowRight")
  await expect(plans.getByLabel("Mensuel")).toBeChecked()
  await plans.screenshot({ path: `${SHOTS}/state-plans-fr.png` })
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
