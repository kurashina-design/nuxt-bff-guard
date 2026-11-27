import { request, createServer } from 'node:http'
import type { RequestOptions } from 'node:http'

export function send(base: string, path: string, options: RequestOptions = {}) {
  return new Promise<{ status: number, headers: import('node:http').IncomingHttpHeaders, body: string }>((resolve, reject) => {
    const req = request(new URL(base), { ...options, path }, (res) => {
      res.setEncoding('utf8')
      let body = ''
      res.on('data', chunk => { body += chunk })
      res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, body }))
      res.on('error', reject)
    })
    req.on('error', reject)
    req.end()
  })
}

export async function upstream() {
  const server = createServer((req, res) => {
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ marked: Object.hasOwn(req.headers, 'x-internal-request') }))
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('No upstream address')
  return { server, url: 'http://127.0.0.1:' + address.port }
}
