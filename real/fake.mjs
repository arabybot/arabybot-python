// Stands in for ArabyBot's API, so that no message leaves. Writes down what came.
import { createServer } from 'node:http'
import { appendFileSync } from 'node:fs'
createServer((q, a) => {
  let said = ''
  q.on('data', (part) => (said += part)).on('end', () => {
    appendFileSync('calls.txt', `${q.method} ${q.url} ${q.headers.authorization} ${said}\n`)
    const bad = said.includes('nosuch')
    setTimeout(() => {
      a.writeHead(bad ? 422 : 200, { 'content-type': 'application/json' })
      a.end(bad ? '{"error_code":"template_not_found","message_en":"There is no such template"}' : '{"ok":true}')
    }, 700)
  })
}).listen(9777, '0.0.0.0')
