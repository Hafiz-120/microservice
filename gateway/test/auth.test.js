import assert from 'node:assert/strict'
import { test } from 'node:test'
import jwt from 'jsonwebtoken'

process.env.JWT_SECRET = 'gateway-test-secret-that-is-long-enough'

const { authenticate, login, loginRateLimit } = await import('../auth.js')
const { authorizeGatewayRequest } = await import('../access.js')

function makeResponse() {
  return {
    statusCode: 200,
    headers: {},
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
    set(name, value) {
      this.headers[name] = value
      return this
    },
  }
}

function makeRequest({ method = 'GET', path = '/', id = 1, role = 'customer' } = {}) {
  const token = jwt.sign({ role, name: 'Test' }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: String(id),
    issuer: 'toko-gateway',
    expiresIn: '15m',
  })
  return {
    method,
    path,
    ip: `test-${id}`,
    body: {},
    headers: {
      authorization: `Bearer ${token}`,
      'x-user-id': '999',
      'x-user-role': 'admin',
    },
    get(name) {
      return name.toLowerCase() === 'authorization' ? `Bearer ${token}` : undefined
    },
  }
}

test('rejects requests without a bearer token', () => {
  const response = makeResponse()
  authenticate({ get: () => undefined }, response, () => assert.fail('unexpected next'))
  assert.equal(response.statusCode, 401)
})

test('allows public product reviews without trusting caller-supplied identity headers', () => {
  const request = makeRequest({ path: '/reviews/product/7' })
  const response = makeResponse()
  let continued = false

  authorizeGatewayRequest(request, response, () => {
    continued = true
  })

  assert.equal(continued, true)
  assert.equal(request.headers['x-user-id'], undefined)
  assert.equal(request.headers['x-user-role'], undefined)
  assert.equal(request.headers.authorization, undefined)
})

test('issues a verifiable JWT for a valid demo account', async () => {
  const response = makeResponse()
  await login({ body: { username: 'budi', password: 'rahasia123' } }, response)

  assert.equal(response.statusCode, 200)
  const payload = jwt.verify(response.body.data.token, process.env.JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: 'toko-gateway',
  })
  assert.equal(payload.sub, '1')
  assert.equal(payload.role, 'customer')
})

test('rejects invalid demo credentials', async () => {
  const response = makeResponse()
  await login({ body: { username: 'budi', password: 'incorrect' } }, response)
  assert.equal(response.statusCode, 401)
})

test('rejects a customer from another user cart', () => {
  const response = makeResponse()
  let continued = false
  authorizeGatewayRequest(makeRequest({ path: '/carts/2' }), response, () => {
    continued = true
  })
  assert.equal(response.statusCode, 403)
  assert.equal(continued, false)
})

test('allows an admin product mutation and leaves ownership validation to services', () => {
  const adminResponse = makeResponse()
  let adminContinued = false
  authorizeGatewayRequest(makeRequest({ method: 'DELETE', path: '/products/5', role: 'admin' }), adminResponse, () => {
    adminContinued = true
  })
  assert.equal(adminContinued, true)

  const cartResponse = makeResponse()
  const cartRequest = makeRequest({ method: 'POST', path: '/carts', id: 2 })
  cartRequest.body = { user_id: 1, product_id: 5, quantity: 1 }
  authorizeGatewayRequest(cartRequest, cartResponse, () => {})
  assert.equal(cartRequest.body.user_id, 1)
  assert.equal(cartRequest.headers['x-user-id'], '2')
  assert.equal(cartRequest.headers['x-user-role'], 'customer')
  assert.equal(cartRequest.headers.authorization, undefined)
})

test('denies unknown routes and limits login attempts per IP', () => {
  const unknownResponse = makeResponse()
  const unknownRequest = makeRequest({ path: '/admin' })
  authorizeGatewayRequest(unknownRequest, unknownResponse, () => assert.fail('unexpected next'))
  assert.equal(unknownResponse.statusCode, 404)
  assert.equal(unknownRequest.headers['x-user-id'], undefined)

  let limitedStatus = 0
  for (let attempt = 0; attempt < 11; attempt += 1) {
    const attemptResponse = makeResponse()
    loginRateLimit({ ip: 'rate-limit-test' }, attemptResponse, () => {})
    limitedStatus = attemptResponse.statusCode
  }
  assert.equal(limitedStatus, 429)
})
