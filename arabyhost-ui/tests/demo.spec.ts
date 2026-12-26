import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"

const SHOTS = process.env.SHOTS ?? "test-results/shots"
const PAGES = { en: "/ui/", ar: "/ui/ar/" } as const
const WIDTHS = { desktop: 1280, phone: 390 } as const

for (const [lang, path] of Object.entries(PAGES)) {
  for (const theme of ["light", "dark"] as const) {
    for (const [size, width] of Object.entries(WIDTHS)) {
      test(`${lang} ${theme} ${size}`, async ({ browser }) => {
        const context = await browser.newContext({
          colorScheme: theme,
          viewport: { width, height: 900 },
          deviceScaleFactor: size === "phone" ? 2 : 1,
          reducedMotion: "reduce",
        })
        const page = await context.newPage()
        const errors: string[] = []
        // The brand font is on the site only, so its absence elsewhere is no error.
        page.on("console", (one) => {
          if (one.type() === "error" && !one.location().url.includes("/fonts/")) errors.push(one.text())
        })
        page.on("pageerror", (one) => errors.push(String(one)))
        await page.goto(path)
        await page.waitForLoadState("networkidle")
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(1500)
        const { height } = (await page.locator("body").boundingBox())!
        if (size === "desktop") {
          await page.screenshot({ path: `${SHOTS}/${lang}-${theme}-${size}.png`, fullPage: true })
        }
        // A phone page is very tall, so it is cut into pieces.
        for (let y = 0; size === "phone" && y < height; y += 1500) {
          await page.screenshot({
            path: `${SHOTS}/${lang}-${theme}-${size}-${y / 1500}.png`,
            clip: { x: 0, y, width, height: Math.min(1500, height - y) },
            fullPage: true,
          })
        }

        expect(errors).toEqual([])
        expect(await page.locator("html").getAttribute("dir")).toBe(lang === "ar" ? "rtl" : "ltr")
        // Nothing may push the page sideways, on small phones either.
        for (const narrow of [width, 360, 320]) {
          await page.setViewportSize({ width: narrow, height: 900 })
          const over = await page.evaluate(
            () =>
              document.documentElement.scrollWidth > document.documentElement.clientWidth
                ? [...document.querySelectorAll("body *")]
                    .filter((one) => {
                      const { left, right } = one.getBoundingClientRect()
                      return right > innerWidth + 1 || left < -1
                    })
                    .slice(0, 5)
                    .map((one) => `${one.tagName}.${one.getAttribute("class")}`)
                : []
          )
          expect(over, `${narrow} px`).toEqual([])
        }
        await page.setViewportSize({ width, height: 900 })
        const { violations } = await new AxeBuilder({ page }).analyze()
        expect(
          violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target + " " + node.failureSummary).join(" | ")}`)
        ).toEqual([])
      })
    }
  }
}

test("the page can be read without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto("/ui/")
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await expect(page.locator("[data-slot]").first()).toBeVisible()
})
