import cors from 'cors'
import express from 'express'
import { fixRequestBody } from 'http-proxy-middleware'
import { authenticate, currentUser, login, loginRateLimit } from './auth.js'
import { authorizeGatewayRequest } from './access.js'
import { catalog } from './catalog.js'
import { config } from './config.js'
import { requestContext } from './context.js'
import { accessLog } from './accesslog.js'
import { sendFailure } from './failures.js'
import { log } from './logger.js'
import { registry, stats } from './metrics.js'
import { serviceProxy } from './proxy.js'
import { upstreams } from './upstream.js'

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET belum dikonfigurasi')
}

const app = express()
app.use(cors({ exposedHeaders: ['X-Request-Id'] }))
app.use(requestContext)
app.use(accessLog)

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'gateway' }))
app.post('/auth/login', loginRateLimit, express.json(), login)
app.get('/auth/me', authenticate, currentUser)

app.use(authorizeGatewayRequest)

app.get('/health/circuits', (req, res) => {
  res.json({
    message: 'Berhasil',
    data: Object.values(upstreams).map((upstream) => upstream.breaker.snapshot()),
  })
})

app.get('/metrics', (_req, res) => {
  res.set('Content-Type', 'text/plain; version=0.0.4; charset=utf-8').send(registry.render())
})

app.get('/health/stats', (_req, res) => {
  res.json({ message: 'Berhasil', data: stats() })
})

app.use(catalog)

function forwardIdentity(proxyReq, req) {
  proxyReq.removeHeader('authorization')
  proxyReq.removeHeader('x-user-id')
  proxyReq.removeHeader('x-user-role')
  if (req.auth) {
    proxyReq.setHeader('X-User-Id', String(req.auth.id))
    proxyReq.setHeader('X-User-Role', req.auth.role)
  }
  proxyReq.setHeader('X-Request-Id', req.id)
  fixRequestBody(proxyReq, req)
}

const routes = [
  ['/products', 'product'],
  ['/carts', 'cart'],
  ['/reviews', 'review'],
  ['/orders', 'order'],
]

for (const [path, service] of routes) {
  app.use(serviceProxy({
    path,
    service,
    forwardIdentity,
    pathRewrite: service === 'order' ? { '^/orders': '/api/orders' } : undefined,
  }))
}

app.use((error, req, res, _next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Body request harus berupa JSON yang valid' })
  }
  if (sendFailure(res, error)) return
  log.error('kesalahan tak terduga di gateway', { error, stack: error.stack })
  return res.status(500).json({ message: 'Terjadi kesalahan di gateway' })
})

app.listen(config.port, (error) => {
  if (error) {
    log.error('Gateway gagal berjalan', { error })
    process.exit(1)
  }
  log.info(`Gateway di http://localhost:${config.port}`, { port: config.port, logLevel: config.logLevel })
})
