const { test } = require("node:test")
const assert = require("node:assert/strict")
const { fill, optionsOf, recipient } = require("../.medusa/server/src/lib/orders.js")

const order = {
  id: "order_1", display_id: 7, currency_code: "egp", total: 450,
  shipping_address: { first_name: "Mona", phone: "01001234567", country_code: "eg" },
  customer: { phone: "+201112223334" },
}

test("writes to the shipping address first, then to the account, then to the billing address", () => {
  assert.equal(recipient(order), "201001234567")
  assert.equal(recipient({ ...order, shipping_address: { country_code: "eg", phone: "" } }), "201112223334")
  assert.equal(recipient({ ...order, shipping_address: null, customer: null, billing_address: { phone: "0501234567", country_code: "sa" } }), "966501234567")
  assert.equal(recipient({ ...order, shipping_address: null, customer: null }), null)
})

test("fills a message from functions and from plain values", () => {
  const shipment = { id: "ful_1", labels: [{ tracking_number: "EG123" }] }
  assert.deepEqual(
    fill({ template: "t", variables: (o, s) => [o.shipping_address.first_name, o.display_id, s.labels[0].tracking_number], language: "ar" }, order, shipment),
    { variables: ["Mona", 7, "EG123"], language: "ar", header: undefined, buttons: undefined }
  )
  assert.deepEqual(fill({ template: "t" }, order).variables, [])
})

test("finds its options in the configuration, whatever way the plugin was installed", () => {
  const options = { messages: { placed: { template: "t" } } }
  for (const resolve of ["medusa-notification-whatsapp", "./node_modules/medusa-notification-whatsapp", "C:\\shop\\medusa-notification-whatsapp"])
    assert.equal(optionsOf({ plugins: ["another-plugin", { resolve: "third", options: {} }, { resolve, options }] }), options)
  assert.deepEqual(optionsOf({ plugins: [{ resolve: "medusa-notification-whatsapp" }] }), {})
  assert.deepEqual(optionsOf({ plugins: [{ resolve: "my-medusa-notification-whatsapp-2", options }] }), {})
  assert.deepEqual(optionsOf({}), {})
})
