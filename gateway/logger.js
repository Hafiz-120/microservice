import { config } from './config.js'
import { getContext } from './context.js'

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 }
const SECRET_FIELD = /authorization|password|secret|token|cookie|api[-_]?key/i

const plain = (value) => (
  value instanceof Error
    ? { name: value.name, message: value.message, code: value.code }
    : value
)

export function sanitize(fields) {
  const result = {}
  for (const [key, value] of Object.entries(fields)) {
    result[key] = SECRET_FIELD.test(key) ? '[disembunyikan]' : plain(value)
  }
  return result
}

export function createLogger(base = {}, { level = config.logLevel, write = writeLine } = {}) {
  const threshold = LEVELS[level] ?? LEVELS.info

  function emit(name, msg, fields = {}) {
    if (LEVELS[name] < threshold) return
    write(JSON.stringify({
      time: new Date().toISOString(),
      level: name,
      msg,
      ...base,
      ...getContext(),
      ...sanitize(fields),
    }))
  }

  return {
    debug: (msg, fields) => emit('debug', msg, fields),
    info: (msg, fields) => emit('info', msg, fields),
    warn: (msg, fields) => emit('warn', msg, fields),
    error: (msg, fields) => emit('error', msg, fields),
    child: (extra) => createLogger({ ...base, ...extra }, { level, write }),
  }
}

function writeLine(line) {
  process.stdout.write(`${line}\n`)
}

export const log = createLogger({ service: 'gateway' })
