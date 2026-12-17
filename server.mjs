// Local sandbox only. No external identity provider or real database is connected.
import http from 'node:http'
import { createDemo } from './demo.mjs'
const { dispatch } = createDemo()
const port = Number(process.env.PORT || 3000)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port')
const host = '127.0.0.1:' + port
const origin = 'http://' + host
const stop = (res, status) => {
  res.writeHead(status)
  res.end()
}

http
  .createServer(async (req, res) => {
    try {
      if (
        req.headers.host !== host ||
        (req.headers.origin && req.headers.origin !== origin) ||
        !['none', 'same-origin', undefined].includes(req.headers['sec-fetch-site'])
      )
        return stop(res, 403)
      if (!['GET', 'HEAD', 'POST'].includes(req.method)) return stop(res, 405)
      if (!req.url.startsWith('/') || req.url.startsWith('//')) return stop(res, 400)
      const parts = []
      let bytes = 0
      for await (const part of req) {
        bytes += part.length
        if (bytes > 24000) return stop(res, 413)
        parts.push(part)
      }
      const headers = {}
      for (const h of ['content-type', 'x-meipo-pass', 'origin', 'sec-fetch-site']) {
        if (req.headers[h]) headers[h] = req.headers[h]
      }
      const request = new Request(origin + req.url, {
        headers,
        method: req.method,
        body: bytes ? Buffer.concat(parts) : undefined,
      })
      // A local browser without a pass can enter the review panel. Never use this policy on a public host.
      const response = await dispatch(request, !request.headers.has('x-meipo-pass'))
      res.writeHead(response.status, {
        ...Object.fromEntries(response.headers.entries()),
        'X-Frame-Options': 'SAMEORIGIN',
      })
      res.end(Buffer.from(await response.arrayBuffer()))
    } catch {
      if (!res.headersSent) res.writeHead(400)
      res.end()
    }
  })
  .listen(port, '127.0.0.1', () => console.log('煤婆 · 仅限本地演示   ' + origin + '/'))
