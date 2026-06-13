import rateLimit from 'express-rate-limit'
import type { Request } from 'express'
import { logger } from '../lib/logger.js'

function createRateLimiter(options: {
  windowMs: number
  max: number
  keyGenerator?: (req: Request) => string
  message?: Record<string, unknown>
  skipFailedRequests?: boolean
  standardHeaders?: boolean
  legacyHeaders?: boolean
}) {
  return rateLimit({
    windowMs: options.windowMs,
    max: options.max,
    keyGenerator: options.keyGenerator ?? ((req: Request) => req.ip ?? 'unknown'),
    message: options.message ?? {
      success: false,
      error: '请求过于频繁，请稍后再试',
      code: 'TOO_MANY_REQUESTS',
    },
    skipFailedRequests: options.skipFailedRequests ?? false,
    standardHeaders: options.standardHeaders ?? true,
    legacyHeaders: options.legacyHeaders ?? false,
    handler: (req, res, _next, options) => {
      const key = options.keyGenerator ? options.keyGenerator(req, res) : req.ip
      logger.warn(`[RateLimit] Too many requests key=${key}, path=${req.path}`)
      res.status(options.statusCode).json(options.message)
    },
  })
}

export const globalLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: {
    success: false,
    error: '全局请求频率过高（60次/分钟），请稍后重试',
    code: 'GLOBAL_RATE_LIMITED',
  },
})

export const createOrderLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator: (req: Request) => {
    const authReq = req as Request & { user?: { id: number } }
    if (authReq.user && authReq.user.id) {
      return `user:${authReq.user.id}`
    }
    return `ip:${req.ip ?? 'unknown'}`
  },
  message: {
    success: false,
    error: '创建订单过于频繁（10次/分钟），请稍后再试',
    code: 'CREATE_ORDER_RATE_LIMITED',
  },
})

export const inventoryQueryLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  message: {
    success: false,
    error: '库存查询过于频繁（120次/分钟），请稍后重试',
    code: 'INVENTORY_RATE_LIMITED',
  },
})

export const loginLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 5,
  message: {
    success: false,
    error: '登录尝试过于频繁（5次/分钟），请稍后再试',
    code: 'LOGIN_RATE_LIMITED',
  },
})

interface RateLimitConfig {
  name: string
  windowMs: number
  max: number
  scope: 'ip' | 'user' | 'user-or-ip'
}

export const rateLimitConfigs: RateLimitConfig[] = [
  { name: 'global', windowMs: 60 * 1000, max: 60, scope: 'ip' },
  { name: 'createOrder', windowMs: 60 * 1000, max: 10, scope: 'user-or-ip' },
  { name: 'inventoryQuery', windowMs: 60 * 1000, max: 120, scope: 'ip' },
  { name: 'login', windowMs: 60 * 1000, max: 5, scope: 'ip' },
]
