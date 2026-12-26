// Stands in for app.arabybot.com, with the answers its documentation gives. No message is sent.
import { appendFileSync, readFileSync } from "node:fs"
import { createServer } from "node:https"

const [folder] = process.argv.slice(2)
const APPROVED = { order_confirmed: 3, order_shipped: 2, order_delivered: 1, order_canceled: 1 }
const seen = new Map()

function answer({ url, headers }, body) {
  if (headers.authorization !== "Bearer abk_test") return [401, { success: false, error_code: "INVALID_KEY" }]
  if (body.reference && seen.has(body.reference)) return [200, { ...seen.get(body.reference), duplicate: true }]
  if (url === "/api/v1/messages/template") {
    if (!(body.template in APPROVED)) return [404, { success: false, error_code: "TEMPLATE_NOT_FOUND", message_en: "There is no template with this name on this number." }]
    if (APPROVED[body.template] !== body.variables.length) return [422, { success: false, error_code: "BAD_VALUES", message_en: "The template has another number of variables." }]
  } else if (url !== "/api/v1/messages/text") return [404, {}]
  const sent = { success: true, id: 512 + seen.size, message_id: `wamid.${512 + seen.size}`, status: "accepted", to: body.to }
  seen.set(body.reference ?? Symbol("none"), sent)
  return [200, sent]
}

createServer({ key: readFileSync(`${folder}/key.pem`), cert: readFileSync(`${folder}/cert.pem`) }, async (request, response) => {
  let text = ""
  for await (const part of request) text += part
  const body = JSON.parse(text || "null")
  const [status, data] = answer(request, body)
  appendFileSync(`${folder}/calls`, JSON.stringify({ url: request.url, status, body }) + "\n")
  response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data))
}).listen(443)
