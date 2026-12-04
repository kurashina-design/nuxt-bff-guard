import { request } from 'node:http'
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
