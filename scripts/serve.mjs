// Static preview of the compiled app. No wallet endpoints or transaction proxy.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
const root = new URL('../dist/', import.meta.url)
const mime = {
  js: 'text/javascript',
  css: 'text/css',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  woff: 'font/woff',
  woff2: 'font/woff2',
  html: 'text/html',
}
const port = Number(process.env.PORT ?? 3000)
const host = process.env.HOST ?? '127.0.0.1'
createServer(async (req, res) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://mempool.space/testnet4/api/; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'",
  )
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (!['GET', 'HEAD'].includes(req.method)) throw Error()
    const path = req.url.split('?')[0]
    const name = path === '/' ? 'index.html' : path.slice(1)
    if (!/^(?:index\.html|coin\.webp|mark\.svg|assets\/[\w.-]+\.(?:css|js|woff2?))$/.test(name))
      throw Error()
    const body = await readFile(new URL(name, root))
    res.writeHead(200, {
      'Content-Type': mime[name.split('.').at(-1)],
      'Content-Length': body.length,
    })
    res.end(req.method === 'GET' ? body : undefined)
  } catch {
    res.writeHead(404)
    res.end()
  }
}).listen(port, host, () => console.log('Lattice running on ' + host + ' port ' + port))
