// Buys in the running shop as customers do, then ships, delivers and cancels as its admin does, and reads what reached ArabyBot.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

const [folder, publishable, refused] = process.argv.slice(2)
const shop = "http://localhost:9000"
let admin
const ask = async (path, body, method = body ? "POST" : "GET") => {
  const answer = await fetch(shop + path, {
    method,
    headers: { "Content-Type": "application/json", ...(path.startsWith("/store") ? { "x-publishable-api-key": publishable } : admin ? { Authorization: `Bearer ${admin}` } : {}) },
    body: body && JSON.stringify(body),
  })
  const data = await answer.json()
  if (!answer.ok) throw new Error(`${method} ${path}: ${answer.status} ${JSON.stringify(data)}`)
  return data
}
const calls = () => { try { return readFileSync(`${folder}/calls`, "utf8").trim().split("\n").map(line => JSON.parse(line)) } catch { return [] } }
const settle = async count => {
  for (let i = 0; i < 40 && calls().length < count; i++) await new Promise(done => setTimeout(done, 250))
  await new Promise(done => setTimeout(done, 700))
  assert.equal(calls().length, count, JSON.stringify(calls()))
  return calls().at(-1)
}

admin = (await ask("/auth/user/emailpass", { email: "admin@example.com", password: "supersecret" })).token
const { regions } = await ask("/store/regions")
const region = regions.find(one => one.countries.some(country => country.iso_2 === "eg"))
const { products } = await ask(`/store/products?region_id=${region.id}&limit=1&fields=*variants`)

async function buy(phone, email = "mona@example.com") {
  const address = { first_name: "Mona", last_name: "Ali", address_1: "1 Tahrir", city: "Cairo", postal_code: "11511", country_code: "eg", phone }
  const { cart } = await ask("/store/carts", { region_id: region.id, email, shipping_address: address, billing_address: address, items: [{ variant_id: products[0].variants[0].id, quantity: 2 }] })
  const { shipping_options } = await ask(`/store/shipping-options?cart_id=${cart.id}`)
  await ask(`/store/carts/${cart.id}/shipping-methods`, { option_id: shipping_options[0].id })
  const { payment_collection } = await ask("/store/payment-collections", { cart_id: cart.id })
  await ask(`/store/payment-collections/${payment_collection.id}/payment-sessions`, { provider_id: "pp_system_default" })
  const done = await ask(`/store/carts/${cart.id}/complete`, {})
  assert.equal(done.type, "order")
  return (await ask(`/admin/orders/${done.order.id}?fields=*items`)).order
}

const kept = async () => (await ask("/admin/notifications?limit=50&fields=id,to,channel,template,status,external_id,resource_id,trigger_type")).notifications.filter(one => one.channel === "whatsapp")

if (refused) {
  // The template is not on the account: the sale goes through, and Medusa keeps the message as failed.
  const before = calls().length
  const order = await buy("0100 123 4567")
  assert.equal((await settle(before + 1)).status, 404)
  assert.equal((await kept()).find(one => one.resource_id === order.id).status, "failure")
  console.log("refused  : the order is placed, and its message is marked as failed")
  process.exit()
}

const order = await buy("0100 123 4567")
let last = await settle(1)
assert.equal(last.url, "/api/v1/messages/template")
assert.equal(last.status, 200)
assert.deepEqual({ ...last.body, variables: last.body.variables.slice(0, 2) }, { to: "201001234567", template: "order_confirmed", language: "en", reference: `order.placed-${order.id}`, variables: ["Mona", String(order.display_id)] })
assert.match(last.body.variables[2], /^\S+\d/)
console.log("placed   ", JSON.stringify(last.body))

const items = order.items.map(({ id, quantity }) => ({ id, quantity }))
const { stock_locations } = await ask("/admin/stock-locations")
const fulfilled = (await ask(`/admin/orders/${order.id}/fulfillments?fields=*fulfillments`, { items, location_id: stock_locations[0].id })).order.fulfillments[0]
await ask(`/admin/orders/${order.id}/fulfillments/${fulfilled.id}/shipments`, { items, labels: [{ tracking_number: "EG123", tracking_url: "https://example.com/EG123", label_url: "https://example.com/label" }] })
last = await settle(2)
assert.deepEqual(last.body, { to: "201001234567", template: "order_shipped", language: "en", reference: `shipment.created-${fulfilled.id}`, variables: [String(order.display_id), "EG123"] })
console.log("shipped  ", JSON.stringify(last.body))

await ask(`/admin/orders/${order.id}/fulfillments/${fulfilled.id}/mark-as-delivered`, {})
last = await settle(3)
assert.deepEqual(last.body, { to: "201001234567", template: "order_delivered", language: "ar", reference: `delivery.created-${fulfilled.id}`, variables: [String(order.display_id)] })
console.log("delivered", JSON.stringify(last.body))

const second = await buy("+966 50 123 4567")
last = await settle(4)
assert.equal(last.body.to, "966501234567")
await ask(`/admin/orders/${second.id}/cancel`, {})
last = await settle(5)
assert.deepEqual(last.body, { to: "966501234567", template: "order_canceled", language: "en", reference: `order.canceled-${second.id}`, variables: [String(second.display_id)] })
console.log("canceled ", JSON.stringify(last.body))

await buy("12") // no complete number: a line in the log, and the sale goes through
await buy("0100 123 4567", "quiet@example.com") // left out by "when"
await settle(5)
console.log("no number, and left out by when: nothing sent")

const ours = await kept()
assert.equal(ours.length, 5)
assert.ok(ours.every(one => one.external_id?.startsWith("wamid.")), JSON.stringify(ours))
console.log("Medusa keeps", ours.length, "notifications, e.g.", JSON.stringify(ours.find(one => one.resource_id === order.id)))
