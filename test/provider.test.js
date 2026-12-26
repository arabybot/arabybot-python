const { test, beforeEach } = require("node:test")
const assert = require("node:assert/strict")
const { WhatsAppNotificationService: Service } = require("../.medusa/server/src/providers/whatsapp/service.js")

let asked, answer
beforeEach(() => {
  asked = []
  answer = [200, { success: true, id: 512, message_id: "wamid.1", status: "accepted" }]
  global.fetch = async (url, init) => {
    asked.push({ url, headers: init.headers, body: JSON.parse(init.body) })
    if (answer instanceof Error) throw answer
    return new Response(JSON.stringify(answer[1]), { status: answer[0] })
  }
})
const service = (more = {}) => new Service({}, { apiKey: "abk_test", language: "ar", ...more })

test("sends an approved template with its reference", async () => {
  const sent = await service({ from: "+20 111 222 3334" }).send({
    to: "+201001234567", channel: "whatsapp", template: "order_confirmed", idempotency_key: "order.placed-order_1",
    data: { variables: ["Mona\nAli", 7], header: "x", buttons: ["7"] },
  })
  assert.deepEqual(sent, { id: "wamid.1" })
  assert.equal(asked[0].url, "https://app.arabybot.com/api/v1/messages/template")
  assert.equal(asked[0].headers.Authorization, "Bearer abk_test")
  assert.deepEqual(asked[0].body, {
    to: "201001234567", from: "201112223334", reference: "order.placed-order_1", template: "order_confirmed",
    variables: ["Mona Ali", "7"], language: "ar", header: "x", buttons: ["7"],
  })
})

test("sends a free text when there is no template", async () => {
  await service().send({ to: "00201001234567", channel: "whatsapp", template: "", content: { text: " Hello " } })
  assert.equal(asked[0].url, "https://app.arabybot.com/api/v1/messages/text")
  assert.deepEqual(asked[0].body, { to: "201001234567", text: "Hello" })
})

test("the language of a message wins over the one in the options", async () => {
  await service().send({ to: "+201001234567", channel: "whatsapp", template: "t", data: { language: "en" } })
  assert.equal(asked[0].body.language, "en")
})

test("does not ask ArabyBot about a message that WhatsApp would refuse", async () => {
  const send = more => service().send({ to: "+201001234567", channel: "whatsapp", template: "t", ...more })
  await assert.rejects(send({ to: "0100 123 4567" }), /not a complete phone number/)
  await assert.rejects(send({ data: { variables: ["a", null] } }), /variable 2 of the template is empty/)
  await assert.rejects(send({ data: { buttons: [""] } }), /button value 1/)
  await assert.rejects(send({ template: "" }), /neither a template nor content.text/)
  assert.equal(asked.length, 0)
})

test("says why ArabyBot refused, without the key or the number", async () => {
  const text = async () => { try { await service().send({ to: "+201001234567", channel: "whatsapp", template: "t", idempotency_key: "k" }) } catch (error) { return error.message } }
  answer = [404, { success: false, error_code: "TEMPLATE_NOT_FOUND", message: "…", message_en: "There is no template with this name." }]
  assert.equal(await text(), "There is no template with this name. (TEMPLATE_NOT_FOUND)")
  answer = [401, { success: false, error_code: "INVALID_KEY" }]
  assert.match(await text(), /does not know this send key.*\(INVALID_KEY\)/)
  answer = [502, "<html>"]
  assert.equal(await text(), "ArabyBot could not take the message. (HTTP 502)")
  answer = new Error("fetch failed")
  assert.match(await text(), /may or may not have gone.*it goes once/)
})

test("stops Medusa at the start when the options are wrong", () => {
  assert.throws(() => Service.validateOptions({}), /needs apiKey/)
  assert.throws(() => Service.validateOptions({ apiKey: "abk_x", from: "123" }), /from is not a phone number/)
  Service.validateOptions({ apiKey: "abk_x" })
})
