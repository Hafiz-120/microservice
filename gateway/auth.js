import 'dotenv/config'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { findUser } from './users.js'
import { log } from './logger.js'

const ISSUER = 'toko-gateway'
const EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '15m'
const MAX_LOGIN_ATTEMPTS = 5
const LOGIN_WINDOW_MS = 15 * 60 * 1000
const attemptsByIp = new Map()
const DUMMY_HASH = bcrypt.hashSync('password-palsu', 10)

function getSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error('JWT_SECRET belum dikonfigurasi')
  return secret
}

export function loginRateLimit(req, res, next) {
  const now = Date.now()
  const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown'
  let attempts = attemptsByIp.get(ip)

  if (!attempts || attempts.resetAt <= now) {
    attempts = { count: 0, resetAt: now + LOGIN_WINDOW_MS }
    attemptsByIp.set(ip, attempts)
  }

  if (attempts.count >= MAX_LOGIN_ATTEMPTS) {
    res.set('Retry-After', String(Math.ceil((attempts.resetAt - now) / 1000)))
    return res.status(429).json({ message: 'Terlalu banyak percobaan login. Coba lagi nanti.' })
  }

  attempts.count += 1
  return next()
}

export async function login(req, res) {
  const { username, password } = req.body ?? {}
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ message: 'Username dan password wajib diisi' })
  }

  const user = findUser(username)
  const passwordOk = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH)
  if (!user || !passwordOk) {
    log.warn('login gagal', { requestId: req?.id, ip: req?.ip })
    return res.status(401).json({ message: 'Username atau password salah' })
  }

  const token = jwt.sign({ role: user.role, name: user.name }, getSecret(), {
    algorithm: 'HS256',
    subject: String(user.id),
    issuer: ISSUER,
    expiresIn: EXPIRES_IN,
  })
  log.info('login berhasil', { requestId: req?.id, userId: user.id, ip: req?.ip })

  return res.json({
    message: 'Login berhasil',
    data: { token, user: { id: user.id, name: user.name, role: user.role } },
  })
}

export function authenticate(req, res, next) {
  const authorization = req.get('Authorization')
  const match = typeof authorization === 'string'
    ? authorization.match(/^Bearer\s+(.+)$/i)
    : null

  if (!match) {
    return res.status(401).json({ message: 'Token autentikasi wajib diisi' })
  }

  try {
    const payload = jwt.verify(match[1], getSecret(), {
      algorithms: ['HS256'],
      issuer: ISSUER,
    })
    const id = Number(payload.sub)
    if (!Number.isSafeInteger(id) || id < 1 || typeof payload.role !== 'string') {
      return res.status(401).json({ message: 'Token autentikasi tidak valid' })
    }

    req.auth = { id, role: payload.role, name: payload.name }
    return next()
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return res.status(401).json({ message: 'Token autentikasi tidak valid atau kedaluwarsa' })
    }
    return next(error)
  }
}

export function currentUser(req, res) {
  return res.json({ data: req.auth })
}
