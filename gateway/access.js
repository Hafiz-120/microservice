import { authenticate } from './auth.js'

const publicRoutes = [
  ['GET', /^\/catalog$/],
  ['GET', /^\/products(?:\/\d+)?$/],
  ['GET', /^\/reviews\/(?:product\/\d+|[^/]+)$/],
]

const adminRoutes = [
  ['POST', /^\/products$/],
  ['PUT', /^\/products\/\d+$/],
  ['DELETE', /^\/products\/\d+$/],
]

function isMatch(routes, method, path) {
  return routes.some(([allowedMethod, pattern]) => method === allowedMethod && pattern.test(path))
}

function ownerIdForPath(method, path) {
  if ((method === 'GET' || method === 'DELETE') && /^\/carts\/\d+$/.test(path)) {
    return Number(path.split('/')[2])
  }
  const orderList = path.match(/^\/orders\/user\/(\d+)$/)
  if (method === 'GET' && orderList) return Number(orderList[1])
  return null
}

function hasAuthenticatedRoute(method, path) {
  return (
    (method === 'GET' && /^\/carts\/\d+$/.test(path))
    || (method === 'POST' && path === '/carts')
    || ((method === 'PUT' || method === 'DELETE') && /^\/carts\/items\/\d+$/.test(path))
    || (method === 'DELETE' && /^\/carts\/\d+$/.test(path))
    || (method === 'POST' && path === '/reviews')
    || ((method === 'PUT' || method === 'DELETE') && /^\/reviews\/[^/]+$/.test(path))
    || (method === 'POST' && path === '/orders')
    || (method === 'GET' && /^\/orders\/user\/\d+$/.test(path))
    || (method === 'GET' && /^\/orders\/\d+$/.test(path))
    || (method === 'PATCH' && /^\/orders\/\d+\/pay$/.test(path))
  )
}

export function authorizeGatewayRequest(req, res, next) {
  delete req.headers['x-user-id']
  delete req.headers['x-user-role']

  if (isMatch(publicRoutes, req.method, req.path)) {
    delete req.headers.authorization
    return next()
  }
  if (!isMatch(adminRoutes, req.method, req.path) && !hasAuthenticatedRoute(req.method, req.path)) {
    return res.status(404).json({ message: 'Endpoint tidak dikenal' })
  }

  return authenticate(req, res, () => {
    delete req.headers.authorization
    req.headers['x-user-id'] = String(req.auth.id)
    req.headers['x-user-role'] = req.auth.role

    if (isMatch(adminRoutes, req.method, req.path) && req.auth.role !== 'admin') {
      return res.status(403).json({ message: 'Akses hanya untuk admin' })
    }

    const ownerId = ownerIdForPath(req.method, req.path)
    if (ownerId !== null && ownerId !== req.auth.id) {
      return res.status(403).json({ message: 'Akses ditolak: data ini bukan milik Anda' })
    }

    return next()
  })
}
