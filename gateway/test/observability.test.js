import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.JWT_SECRET = 'observability-test-secret-that-is-long-enough'

const { createLogger, sanitize } = await import('../logger.js')
const { requestContext, getContext, propagationHeaders } = await import('../context.js')
const { createRegistry, routeLabel, quantile, stats } = await import('../metrics.js')
const { retry, createBreaker } = await import('../resilience.js')
const { windowOf, evaluate } = await import('../tools/monitor.js')

function loggerOutput(level = 'debug') {
  const lines = []
  const log = createLogger({ service: 'uji' }, {
    level,
    write: (line) => lines.push(JSON.parse(line)),
  })
  return { log, lines }
}

test('logger menulis satu objek JSON dengan level dan pesan', () => {
  const { log, lines } = loggerOutput()
  log.info('kejadian', { status: 200 })
  assert.equal(lines.length, 1)
  assert.equal(lines[0].level, 'info')
  assert.equal(lines[0].msg, 'kejadian')
  assert.equal(lines[0].status, 200)
})

test('logger menyembunyikan authorization', () => {
  assert.deepEqual(sanitize({ authorization: 'Bearer rahasia' }), { authorization: '[disembunyikan]' })
})

test('logger menyembunyikan password', () => {
  assert.equal(sanitize({ password: 'rahasia123' }).password, '[disembunyikan]')
})

test('logger menyembunyikan token', () => {
  assert.equal(sanitize({ accessToken: 'abc' }).accessToken, '[disembunyikan]')
})

test('logger menyembunyikan cookie', () => {
  assert.equal(sanitize({ cookie: 'session=abc' }).cookie, '[disembunyikan]')
})

test('logger menyembunyikan secret', () => {
  assert.equal(sanitize({ secret: 'abc' }).secret, '[disembunyikan]')
})

test('logger menyembunyikan api-key', () => {
  assert.equal(sanitize({ 'api-key': 'abc' })['api-key'], '[disembunyikan]')
})

test('logger mengubah Error menjadi objek biasa', () => {
  const error = new Error('gagal')
  error.code = 'E_TEST'
  assert.deepEqual(sanitize({ error }).error, {
    name: 'Error',
    message: 'gagal',
    code: 'E_TEST',
  })
})

test('logger debug ditulis pada level debug', () => {
  const { log, lines } = loggerOutput('debug')
  log.debug('detail')
  assert.equal(lines.length, 1)
})

test('logger debug tidak ditulis pada level info', () => {
  const { log, lines } = loggerOutput('info')
  log.debug('detail')
  assert.equal(lines.length, 0)
})

test('logger child membawa field dasar', () => {
  const lines = []
  const log = createLogger({ service: 'uji' }, { level: 'info', write: (line) => lines.push(JSON.parse(line)) }).child({ module: 'catalog' })
  log.info('uji')
  assert.equal(lines[0].module, 'catalog')
})

test('requestContext menerima ID yang wajar', () => {
  const req = { get: () => 'pesanan-uji-0042', id: undefined }
  const res = { set: () => res, headers: {} }
  res.set = (name, value) => { res.headers[name] = value; return res }
  requestContext(req, res, () => {})
  assert.equal(req.id, 'pesanan-uji-0042')
  assert.equal(res.headers['X-Request-Id'], 'pesanan-uji-0042')
})

test('requestContext mengganti ID yang mengandung spasi', () => {
  const req = { get: () => 'id tidak wajar' }
  const res = { set: () => res }
  requestContext(req, res, () => {})
  assert.match(req.id, /^[A-Fa-f0-9-]{36}$/)
})

test('requestContext mengganti ID yang terlalu pendek', () => {
  const req = { get: () => 'pendek' }
  const res = { set: () => res }
  requestContext(req, res, () => {})
  assert.notEqual(req.id, 'pendek')
})

test('getContext mengembalikan requestId dalam request', () => {
  const req = { get: () => 'context-uji-0001' }
  const res = { set: () => res }
  requestContext(req, res, () => {
    assert.equal(getContext().requestId, 'context-uji-0001')
  })
})

test('propagationHeaders mengembalikan header dalam request', () => {
  const req = { get: () => 'propagasi-uji-001' }
  const res = { set: () => res }
  requestContext(req, res, () => {
    assert.deepEqual(propagationHeaders(), { 'X-Request-Id': 'propagasi-uji-001' })
  })
})

test('AsyncLocalStorage tetap terbaca setelah await', async () => {
  const req = { get: () => 'await-uji-0001' }
  const res = { set: () => res }
  await new Promise((resolve) => requestContext(req, res, async () => {
    await Promise.resolve()
    assert.equal(getContext().requestId, 'await-uji-0001')
    resolve()
  }))
})

test('dua request konteks tidak saling tertukar', async () => {
  const reqA = { get: () => 'context-dua-0001' }
  const reqB = { get: () => 'context-dua-0002' }
  const res = { set: () => res }
  let valueA
  let valueB
  await Promise.all([
    new Promise((resolve) => requestContext(reqA, res, async () => {
      await Promise.resolve()
      valueA = getContext().requestId
      resolve()
    })),
    new Promise((resolve) => requestContext(reqB, res, async () => {
      await Promise.resolve()
      valueB = getContext().requestId
      resolve()
    })),
  ])
  assert.equal(valueA, 'context-dua-0001')
  assert.equal(valueB, 'context-dua-0002')
})

test('counter menaikkan satu deret', () => {
  const registry = createRegistry()
  const counter = registry.counter('uji_counter', 'uji')
  counter.inc({ route: '/a' }, 2)
  counter.inc({ route: '/a' })
  assert.equal(counter.entries()[0].value, 3)
})

test('gauge dapat naik dan turun', () => {
  const registry = createRegistry()
  const gauge = registry.gauge('uji_gauge', 'uji')
  gauge.inc(3)
  gauge.dec(1)
  assert.equal(gauge.entries()[0].value, 2)
})

test('gauge dapat disetel', () => {
  const registry = createRegistry()
  const gauge = registry.gauge('uji_set', 'uji')
  gauge.set(7)
  assert.equal(gauge.entries()[0].value, 7)
})

test('histogram menghitung bucket kumulatif', () => {
  const registry = createRegistry()
  const histogram = registry.histogram('uji_histogram', 'uji', [0.1, 1])
  histogram.observe({ route: '/a' }, 0.05)
  histogram.observe({ route: '/a' }, 0.5)
  const entry = histogram.entries()[0]
  assert.deepEqual(entry.buckets.map(({ count }) => count), [1, 2, 2])
})

test('histogram memasukkan nilai di atas batas ke +Inf', () => {
  const registry = createRegistry()
  const histogram = registry.histogram('uji_inf', 'uji', [0.1])
  histogram.observe({}, 2)
  assert.equal(histogram.entries()[0].buckets.at(-1).count, 1)
})

test('routeLabel merangkum angka sebagai :id', () => {
  assert.equal(routeLabel('/products/42'), '/products/:id')
})

test('routeLabel menggabungkan path tidak dikenal', () => {
  assert.equal(routeLabel('/acak-123'), 'other')
})

test('routeLabel mempertahankan route katalog', () => {
  assert.equal(routeLabel('/catalog'), '/catalog')
})

test('render metrics memuat HELP dan TYPE', () => {
  const registry = createRegistry()
  registry.counter('uji_render', 'Uji render')
  const text = registry.render()
  assert.match(text, /# HELP uji_render Uji render/)
  assert.match(text, /# TYPE uji_render counter/)
})

test('label dengan tanda kutip di-escape', () => {
  const registry = createRegistry()
  const counter = registry.counter('uji_escape', 'uji')
  counter.inc({ route: 'a"b\nc' })
  assert.match(registry.render(), /route="a\\"b\\nc"/)
})

test('quantile mengembalikan null untuk histogram kosong', () => {
  assert.equal(quantile(0.95, [{ le: 1, count: 0 }, { le: Infinity, count: 0 }]), null)
})

test('quantile menghitung median bucket sederhana', () => {
  const result = quantile(0.5, [{ le: 0.1, count: 1 }, { le: 0.2, count: 2 }, { le: Infinity, count: 2 }])
  assert.equal(result, 0.1)
})

test('stats mengembalikan struktur ringkasan', () => {
  const result = stats()
  assert.ok(Object.hasOwn(result, 'uptimeSeconds'))
  assert.ok(Object.hasOwn(result, 'requests'))
  assert.ok(Object.hasOwn(result, 'latency'))
})

test('retry memanggil onRetry sebelum jeda', async () => {
  const events = []
  await assert.rejects(retry(
    async () => { throw new Error('gagal') },
    {
      retries: 1,
      baseMs: 1,
      capMs: 1,
      random: () => 0,
      wait: async () => {},
      onRetry: (event) => events.push(event),
    },
  ))
  assert.equal(events.length, 1)
  assert.equal(events[0].attempt, 1)
})

test('retry tidak memanggil onRetry saat kegagalan tak terulang', async () => {
  const events = []
  await assert.rejects(retry(async () => { throw new Error('gagal') }, {
    retries: 2,
    baseMs: 1,
    capMs: 1,
    shouldRetry: () => false,
    onRetry: (event) => events.push(event),
  }))
  assert.equal(events.length, 0)
})

test('circuit breaker memanggil onStateChange saat terbuka', async () => {
  const changes = []
  const breaker = createBreaker({
    name: 'uji-service',
    failureThreshold: 1,
    onStateChange: (event) => changes.push(event),
  })
  await assert.rejects(breaker.execute(async () => { throw new Error('gagal') }))
  assert.deepEqual(changes, [{ name: 'uji-service', from: 'closed', to: 'open' }])
})

test('perpindahan setara tidak dilaporkan dua kali', async () => {
  const changes = []
  const breaker = createBreaker({
    name: 'uji-service',
    failureThreshold: 2,
    onStateChange: (event) => changes.push(event),
  })
  await assert.rejects(breaker.execute(async () => { throw new Error('gagal') }))
  assert.equal(changes.length, 0)
})

test('breaker setengah terbuka lalu tertutup dilaporkan', async () => {
  let clock = 0
  const changes = []
  const breaker = createBreaker({
    name: 'uji-service',
    failureThreshold: 1,
    resetMs: 10,
    now: () => clock,
    onStateChange: (event) => changes.push(event),
  })
  await assert.rejects(breaker.execute(async () => { throw new Error('gagal') }))
  clock = 10
  await breaker.execute(async () => 'ok')
  assert.deepEqual(changes.map(({ from, to }) => [from, to]), [
    ['closed', 'open'],
    ['open', 'half-open'],
    ['half-open', 'closed'],
  ])
})

test('windowOf menghitung jumlah request rentang', () => {
  const before = { requests: { total: 10, serverErrors: 1 }, latency: { buckets: [{ le: 0.1, count: 10 }, { le: '+Inf', count: 10 }] } }
  const after = { requests: { total: 15, serverErrors: 2 }, latency: { buckets: [{ le: 0.1, count: 14 }, { le: '+Inf', count: 15 }] } }
  const window = windowOf(before, after, 5)
  assert.equal(window.requests, 5)
  assert.equal(window.serverErrors, 1)
  assert.equal(window.perSecond, 1)
})

test('windowOf mendeteksi restart dan menghitung dari awal', () => {
  const before = { requests: { total: 100, serverErrors: 10 }, latency: { buckets: [{ le: '+Inf', count: 100 }] } }
  const after = { requests: { total: 5, serverErrors: 1 }, latency: { buckets: [{ le: '+Inf', count: 5 }] } }
  const window = windowOf(before, after, 5)
  assert.equal(window.requests, 5)
  assert.equal(window.serverErrors, 1)
})

test('windowOf mengembalikan errorRate nol untuk rentang tanpa request', () => {
  const before = { requests: { total: 0, serverErrors: 0 }, latency: { buckets: [{ le: '+Inf', count: 0 }] } }
  const after = { requests: { total: 0, serverErrors: 0 }, latency: { buckets: [{ le: '+Inf', count: 0 }] } }
  const window = windowOf(before, after, 5)
  assert.equal(window.errorRate, 0)
})

test('evaluate memberi peringatan gateway tidak bisa dihubungi', () => {
  const warnings = evaluate({
    gateway: { up: false, circuits: [] },
    services: [],
    window: { requests: 0, errorRate: 0, p95Ms: null },
  })
  assert.ok(warnings.includes('gateway tidak bisa dihubungi atau menolak akun pemantau'))
})

test('evaluate memberi peringatan service tidak sehat', () => {
  const warnings = evaluate({
    gateway: { up: true, circuits: [] },
    services: [{ name: 'review-service', up: false }],
    window: { requests: 0, errorRate: 0, p95Ms: null },
  })
  assert.ok(warnings.includes('review-service tidak menjawab /health'))
})

test('evaluate memberi peringatan breaker terbuka', () => {
  const warnings = evaluate({
    gateway: { up: true, circuits: [{ name: 'product-service', state: 'open' }] },
    services: [{ name: 'product-service', up: true }],
    window: { requests: 0, errorRate: 0, p95Ms: null },
  })
  assert.ok(warnings.includes('circuit breaker product-service sedang open'))
})

test('evaluate memberi peringatan persentase 5xx', () => {
  const warnings = evaluate({
    gateway: { up: true, circuits: [] },
    services: [],
    window: { requests: 20, errorRate: 0.2, p95Ms: 10 },
  })
  assert.ok(warnings.some((warning) => warning.includes('20.0% request')))
})

test('evaluate memberi peringatan p95', () => {
  const warnings = evaluate({
    gateway: { up: true, circuits: [] },
    services: [],
    window: { requests: 20, errorRate: 0, p95Ms: 1500 },
  })
  assert.ok(warnings.includes('p95 1500 ms (batas 1000 ms)'))
})
