import {expect, test} from "@playwright/test";

/** Stands in for LanguageTool: nothing leaves the test machine. */
async function service(page, answer) {
  const sent = [];
  await page.route("https://api.languagetool.org/**", async (route) => {
    sent.push(new URLSearchParams(route.request().postData()));
    await route.fulfill(answer(sent.at(-1).get("text")));
  });
  return sent;
}
const found = (...list) => (text) => ({
  headers: {"access-control-allow-origin": "*"},
  json: {language: {code: "ar"}, matches: list.filter(([w]) => text.includes(w)).map(([w, values, id = "TYPOS"]) => ({offset: text.indexOf(w), length: w.length, message: `عن ${w}`, replacements: values.map((value) => ({value})), rule: {category: {id}}}))},
});

test("nothing is sent before the button is pressed", async ({page}) => {
  const sent = await service(page, found());
  await page.goto("/test/page.html");
  await page.locator("#reply").evaluate((a) => a.setSelectionRange(a.value.length, a.value.length));
  await page.locator("#reply").pressSequentially(" وشكرا");
  await page.waitForTimeout(400);
  expect(sent).toHaveLength(0);
  await page.getByRole("button", {name: "دقّق النص"}).click();
  await expect(page.getByRole("status")).toHaveText("4 ملاحظات.");
  expect(sent).toHaveLength(1);
  expect([...sent[0].keys()]).toEqual(["language", "text"]);
});

test("one press puts a word right and the form hears of it", async ({page}) => {
  await service(page, found(["متوفر الان", ["متوفرا لان"]], ["السعر", ["المقاس", "السعور"], "GRAMMAR"]));
  await page.goto("/test/page.html");
  await page.evaluate(() => { window.heard = 0; document.querySelector("#reply").addEventListener("input", () => window.heard++); });
  await page.getByRole("button", {name: "دقّق النص"}).click();
  await expect(page.locator(".tp-item")).toHaveCount(5);
  await expect(page.locator(".tp-mark")).toHaveText(["انشاء", ",", "لاكن", "السعر", "الان"]);
  await page.getByRole("button", {name: "المقاس", exact: true}).click();
  await expect(page.locator("#reply")).toHaveValue("انشاء الله نرسل لحضرتك الطلب بكرة, لاكن المقاس غير متوفر الان");
  expect(await page.evaluate(() => window.heard)).toBe(1);
  await page.getByRole("button", {name: "صحّح الواضح (4)"}).click();
  await expect(page.locator("#reply")).toHaveValue("إن شاء الله نرسل لحضرتك الطلب بكرة، لكن المقاس غير متوفر الآن");
  await expect(page.getByRole("status")).toHaveText("لم نجد أخطاء.");
});

test("the lines stay under their words, also after scrolling and resizing", async ({page}) => {
  await service(page, found());
  await page.goto("/test/page.html");
  await page.locator("#reply").fill(`${"سطر من النص الصحيح في الرد\n".repeat(12)}هذة الكلمة`);
  await page.getByRole("button", {name: "دقّق النص"}).click();
  await page.locator(".tp-word").click();
  expect(await page.evaluate(() => { const a = document.querySelector("#reply"); return a.value.slice(a.selectionStart, a.selectionEnd); })).toBe("هذة");
  await page.locator("#reply").evaluate((a) => { a.scrollTop = a.scrollHeight; });
  const inside = () => page.evaluate(() => {
    const a = document.querySelector("#reply").getBoundingClientRect();
    const m = document.querySelector(".tp-mark").getBoundingClientRect();
    const marks = document.querySelector(".tp-marks");
    return {in: m.top >= a.top && m.bottom <= a.bottom && m.right <= a.right && m.left >= a.left, same: Math.abs(marks.scrollTop - document.querySelector("#reply").scrollTop) < 2, tall: Math.abs(marks.scrollHeight - document.querySelector("#reply").scrollHeight) < 4};
  });
  await expect.poll(inside).toEqual({in: true, same: true, tall: true});
  await page.setViewportSize({width: 380, height: 700});
  await page.locator("#reply").evaluate((a) => { a.scrollTop = a.scrollHeight; });
  await expect.poll(inside).toEqual({in: true, same: true, tall: true});
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("typing keeps the rest of the list, and an ignored word stays ignored", async ({page}) => {
  await service(page, found());
  await page.goto("/test/page.html");
  await page.getByRole("button", {name: "دقّق النص"}).click();
  await page.locator(".tp-item", {hasText: "لاكن"}).getByRole("button", {name: "تجاهل"}).click();
  await expect(page.locator(".tp-item")).toHaveCount(3);
  await page.locator("#reply").evaluate((a) => a.setSelectionRange(11, 11));
  await page.locator("#reply").pressSequentially("سوف ");
  await expect(page.locator("#reply")).toHaveValue(/^انشاء الله سوف نرسل/);
  await expect(page.locator(".tp-mark")).toHaveText(["انشاء", ",", "الان"]);
  await page.getByRole("button", {name: "دقّق النص"}).click();
  await expect(page.locator(".tp-item")).toHaveCount(3);
});

test("a busy service is said in words, beside what is found without it", async ({page}) => {
  let busy = true;
  await service(page, (text) => (busy ? {status: 429, headers: {"access-control-allow-origin": "*"}, body: ""} : found()(text)));
  await page.goto("/test/page.html");
  await page.getByRole("button", {name: "دقّق النص"}).click();
  await expect(page.getByRole("status")).toContainText("مشغولة");
  await expect(page.locator(".tp-item")).toHaveCount(4);
  busy = false;
  await page.getByRole("button", {name: "دقّق النص"}).click();
  await expect(page.getByRole("status")).toHaveText("4 ملاحظات.");
});

test("destroy leaves the page as it was", async ({page}) => {
  await page.goto("/test/page.html");
  const same = await page.evaluate(() => {
    const area = document.querySelector("#reply");
    const handle = TextareaProofreader.attach(area);
    handle.destroy();
    return document.querySelectorAll(".tp, .tp-marks").length;
  });
  expect(same).toBe(0);
});
