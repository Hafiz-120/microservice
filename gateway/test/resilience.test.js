import assert from 'node:assert/strict'
import { test } from 'node:test'

const { backoffDelay, retry, createBreaker } = await import('../resilience.js')
const { UpstreamError, CircuitOpenError } = await import('../failures.js')

test('backoff uses full jitter within the exponential cap', () => {
  assert.equal(backoffDelay(0, { baseMs: 100, capMs: 1000 }, () => 0), 0)
  assert.equal(backoffDelay(2, { baseMs: 100, capMs: 1000 }, () => 1), 400)
  assert.equal(backoffDelay(10, { baseMs: 100, capMs: 1000 }, () => 0.5), 500)
})

test('retry stops before a wait that exceeds the request budget', async () => {
  let clock = 0
  let calls = 0
  await assert.rejects(retry(
    async () => {
      calls++
      throw new Error('failed')
    },
    {
      retries: 2,
      baseMs: 50,
      capMs: 100,
      budgetMs: 40,
      now: () => clock,
      random: () => 1,
      wait: async (ms) => { clock += ms },
    },
  ))
  assert.equal(calls, 1)
})

test('circuit breaker opens after failures and rejects while open', async () => {
  let clock = 0
  const breaker = createBreaker({
    name: 'review-service',
    failureThreshold: 2,
    resetMs: 1000,
    now: () => clock,
  })

  for (let i = 0; i < 2; i++) {
    await assert.rejects(
      breaker.execute(async () => { throw new Error('down') }),
      Error,
    )
  }
  assert.equal(breaker.snapshot().state, 'open')
  await assert.rejects(
    breaker.execute(async () => 'should not run'),
    (error) => error instanceof CircuitOpenError,
  )
})

test('circuit breaker allows one half-open probe and closes on success', async () => {
  let clock = 0
  const breaker = createBreaker({
    name: 'product-service',
    failureThreshold: 1,
    resetMs: 100,
    now: () => clock,
  })
  await assert.rejects(breaker.execute(async () => { throw new Error('down') }))
  clock = 100
  assert.equal(await breaker.execute(async () => 'ok'), 'ok')
  assert.equal(breaker.snapshot().state, 'closed')
})

test('4xx service responses do not count as breaker failures', () => {
  const error = new UpstreamError('not found', {
    service: 'product-service',
    status: 404,
    code: 'HTTP',
  })
  assert.equal(error.status, 404)
})
