import cors from 'cors'
import express from 'express'
import { createProxyMiddleware } from 'http-proxy-middleware'
import { authenticate, currentUser, login, loginRateLimit } from './auth.js'
import { authorizeGatewayRequest } from './access.js'

const PORT = process.env.PORT ?? 8080
const PRODUCT_URL = process.env.PRODUCT_URL ?? 'http://localhost:3000'
const CART_URL = process.env.CART_URL ?? 'http://localhost:3001'
const REVIEW_URL = process.env.REVIEW_URL ?? 'http://localhost:3002'
const ORDER_URL = process.env.ORDER_URL ?? 'http://localhost:3003'

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET harus dikonfigurasi dengan minimal 32 karakter')
}

const app = express()
app.use(cors())

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'gateway' }))
app.post('/auth/login', loginRateLimit, express.json(), login)
app.get('/auth/me', authenticate, currentUser)

app.use(authorizeGatewayRequest)

app.get('/catalog', async (_req, res, next) => {
  let productResponse
  try {
    productResponse = await fetch(`${PRODUCT_URL}/products`)
  } catch (error) {
    if (error instanceof TypeError) {
      return res.status(503).json({
        message: 'Product service tidak dapat dihubungi, coba lagi nanti',
      })
    }
    return next(error)
  }

  if (!productResponse.ok) {
    return res.status(502).json({ message: 'Product service mengembalikan error' })
  }

  try {
    const { data: products } = await productResponse.json()
    if (!Array.isArray(products)) {
      return res.status(502).json({ message: 'Respons product service tidak valid' })
    }

    const catalog = await Promise.all(products.map(async (product) => {
      try {
        const reviewResponse = await fetch(`${REVIEW_URL}/reviews/product/${product.id}`)
        if (!reviewResponse.ok) throw new Error('review-service error')
        const { data } = await reviewResponse.json()
        return { ...product, rating: data.summary }
      } catch {
        return { ...product, rating: null }
      }
    }))

    return res.json({ message: 'Berhasil mengambil katalog', data: catalog })
  } catch (error) {
    return next(error)
  }
})

const proxyOptions = (target, pathRewrite) => ({
  target,
  changeOrigin: true,
  ...(pathRewrite ? { pathRewrite } : {}),
  on: {
    proxyReq(proxyReq, req) {
      if (req.auth) {
        proxyReq.setHeader('X-User-Id', String(req.auth.id))
        proxyReq.setHeader('X-User-Role', req.auth.role)
      }
    },
  },
})

for (const [path, target] of [
  ['/products', PRODUCT_URL],
  ['/carts', CART_URL],
  ['/reviews', REVIEW_URL],
  ['/orders', ORDER_URL],
]) {
  app.use(createProxyMiddleware({
    ...proxyOptions(target, path === '/orders' ? { '^/orders': '/api/orders' } : undefined),
    pathFilter: path,
  }))
}

app.use((error, _req, res, _next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Body request harus berupa JSON yang valid' })
  }
  console.error(error)
  return res.status(500).json({ message: 'Terjadi kesalahan di gateway' })
})

app.listen(PORT, (error) => {
  if (error) {
    console.error(`Gateway gagal berjalan: ${error.message}`)
    process.exit(1)
  }
  console.log(`Gateway di http://localhost:${PORT}`)
})
