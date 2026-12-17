import { log } from './logger.js'
import { metrics, routeLabel } from './metrics.js'

const INTERNAL = /^\/(metrics$|health\/)/

export function accessLog(req, res, next) {
  const started = performance.now()
  const path = req.originalUrl.split('?')[0]
  const internal = INTERNAL.test(path)
  if (!internal) metrics.inflight.inc()

  res.on('close', () => {
    const aborted = !res.writableFinished
    const status = aborted ? 499 : res.statusCode
    const elapsed = performance.now() - started
    const ms = Math.round(elapsed)
    const level = internal ? 'debug' : status >= 500 ? 'error' : 'info'
    log[level]('request selesai', {
      requestId: req.id,
      method: req.method,
      path,
      status,
      ms,
      userId: req.auth?.id,
    })
    if (!internal) {
      metrics.inflight.dec()
      metrics.requests.inc({ method: req.method, route: routeLabel(path), status })
      metrics.duration.observe({ route: routeLabel(path) }, elapsed / 1000)
    }
  })
  next()
}
