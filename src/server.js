// Shows the chat in the browser of this computer. Nothing here can be reached from another one.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { Chat } from './chat.js'

const files = {
  '/': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'],
  '/view.js': ['view.js', 'text/javascript'],
  '/words.js': ['words.js', 'text/javascript'],
  '/markdown.js': ['markdown.js', 'text/javascript'],
  '/direction.js': ['direction.js', 'text/javascript'],
  '/diff.js': ['diff.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css'],
  '/icon.svg': ['icon.svg', 'image/svg+xml'],
}
const folder = new URL('../public/', import.meta.url)
const actions = ['start', 'open', 'login', 'prompt', 'cancel', 'answer', 'option', 'history', 'load', 'leave']
const headers = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cache-control': 'no-store',
}

export async function serve({ folder: work, version, agents, port = 0 }) {
  const key = randomBytes(24).toString('base64url')
  const pages = new Set()
  const chat = new Chat({
    folder: work,
    version,
    agents,
    publish: (event) => { for (const page of pages) page.write(`data: ${JSON.stringify(event)}\n\n`) },
  })

  const same = (given) => {
    const [a, b] = [Buffer.from(String(given ?? '')), Buffer.from(key)]
    return a.length === b.length && timingSafeEqual(a, b)
  }

  const server = createServer(async (request, response) => {
    const answer = (status, body = '', type = 'text/plain') => {
      response.writeHead(status, { ...headers, 'content-type': `${type}; charset=utf-8` })
      response.end(body)
    }
    try {
      const { port: at } = server.address()
      const host = request.headers.host
      // A page on the web can point its own name at 127.0.0.1; the name in the request gives it away.
      if (host !== `127.0.0.1:${at}` && host !== `localhost:${at}`) return answer(403, 'Wrong host')
      const url = new URL(request.url, `http://${host}`)
      const cookie = `rtl-agent-chat-${at}`
      if (url.pathname === '/' && url.searchParams.has('key')) {
        if (!same(url.searchParams.get('key'))) return answer(403, 'Wrong key')
        response.writeHead(303, { ...headers, 'set-cookie': `${cookie}=${key}; HttpOnly; SameSite=Strict; Path=/`, location: '/' })
        return response.end()
      }
      const sent = (request.headers.cookie ?? '').split(/;\s*/).find((part) => part.startsWith(`${cookie}=`))
      if (!same(sent?.slice(cookie.length + 1))) return answer(403, 'Open the address that the program printed in the terminal.')

      if (request.method === 'GET' && files[url.pathname]) {
        const [name, type] = files[url.pathname]
        return answer(200, await readFile(new URL(name, folder)), type)
      }
      if (request.method === 'GET' && url.pathname === '/events') {
        response.writeHead(200, { ...headers, 'content-type': 'text/event-stream; charset=utf-8' })
        response.write(`data: ${JSON.stringify(chat.snapshot())}\n\n`)
        pages.add(response)
        const beat = setInterval(() => response.write(':\n\n'), 20000)
        return request.on('close', () => { clearInterval(beat); pages.delete(response) })
      }
      const action = url.pathname.slice(1)
      if (request.method === 'POST' && actions.includes(action)) {
        if (request.headers.origin !== `http://${host}` || !/^application\/json/.test(request.headers['content-type'] ?? '')) return answer(403, 'Wrong origin')
        // the page names an agent of the list; which command that is, only the program decides
        const result = await chat[action](JSON.parse((await body(request)) || '{}'))
        return answer(200, JSON.stringify(result ?? {}), 'application/json')
      }
      answer(404, 'Not found')
    } catch (error) {
      if (!response.headersSent) answer(400, JSON.stringify({ error: error.message }), 'application/json')
    }
  })

  await new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve))
  return {
    chat,
    address: `http://127.0.0.1:${server.address().port}/?key=${key}`,
    close() {
      chat.leave()
      for (const page of pages) page.end()
      server.close()
    },
  }
}

async function body(request, limit = 30e6) {
  const parts = []
  let size = 0
  for await (const part of request) {
    size += part.length
    if (size > limit) throw new Error('too large')
    parts.push(part)
  }
  return Buffer.concat(parts).toString('utf8')
}
