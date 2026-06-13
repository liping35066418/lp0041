import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express'
import cors from 'cors'
import path from 'path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import authRoutes from './routes/auth.js'
import equipmentRoutes from './routes/equipment.js'
import inventoryRoutes from './routes/inventory.js'
import orderRoutes from './routes/orders.js'
import teamRoutes from './routes/team.js'
import adminRoutes from './routes/admin.js'
import './lib/db.js'
import { logger, logAudit } from './lib/logger.js'
import {
  globalLimiter,
  loginLimiter,
} from './middleware/rateLimit.js'
import type { AuthRequest } from './middleware/auth.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

dotenv.config()

const app: express.Application = express()

app.set('trust proxy', 1)

app.use(
  cors({
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(',')
      : true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    exposedHeaders: ['X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset'],
    maxAge: 86400,
  }),
)

app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

app.use((req: AuthRequest, res: Response, next: NextFunction) => {
  const startTime = Date.now()
  const { method, originalUrl, ip } = req
  const userId = req.user?.id

  logger.info(`[ACCESS] ${method} ${originalUrl} ip=${ip} user=${userId ?? 'guest'}`)

  res.on('finish', () => {
    const duration = Date.now() - startTime
    const { statusCode } = res
    logger.info(
      `[ACCESS] ${method} ${originalUrl} status=${statusCode} duration=${duration}ms`,
    )

    if (statusCode >= 400 || method !== 'GET') {
      logAudit({
        userId,
        action: `${method}:${originalUrl}`,
        resource: 'api_request',
        ip,
        details: { statusCode, duration },
      })
    }
  })

  next()
})

app.use(globalLimiter)

app.get('/api/health', (_req: Request, res: Response) => {
  const lockStats = (() => {
    try {
      const { lockManager } = require('./lib/lockManager.js')
      return lockManager.getStats()
    } catch {
      return null
    }
  })()

  const cacheStats = (() => {
    try {
      const { cache } = require('./lib/cache.js')
      return { size: cache.size() }
    } catch {
      return null
    }
  })()

  res.status(200).json({
    success: true,
    message: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    service: 'outdoor-rental-platform',
    version: process.env.npm_package_version || '1.0.0',
    components: {
      database: 'connected',
      logger: 'active',
      locks: lockStats,
      cache: cacheStats,
    },
  })
})

app.use('/api/auth', loginLimiter, authRoutes)
app.use('/api/equipment', equipmentRoutes)
app.use('/api/inventory', inventoryRoutes)
app.use('/api/orders', orderRoutes)
app.use('/api/team', teamRoutes)
app.use('/api/admin', adminRoutes)

app.use((error: Error & { status?: number; code?: string }, req: Request, res: Response, _next: NextFunction) => {
  const errorId = `err_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`

  logger.error(
    `[ERROR] id=${errorId} method=${req.method} path=${req.path} message=${error.message}`,
    error,
  )

  const statusCode = error.status || 500
  const isProd = process.env.NODE_ENV === 'production'

  res.status(statusCode).json({
    success: false,
    error: isProd
      ? statusCode === 500
        ? '服务器内部错误'
        : error.message
      : error.message,
    code: error.code || 'INTERNAL_ERROR',
    errorId: isProd ? errorId : undefined,
    stack: isProd ? undefined : error.stack?.split('\n').slice(0, 5),
  })
})

app.use((req: Request, res: Response) => {
  logger.warn(`[404] ${req.method} ${req.originalUrl} ip=${req.ip}`)
  res.status(404).json({
    success: false,
    error: `API不存在: ${req.method} ${req.originalUrl}`,
    code: 'NOT_FOUND',
    path: req.originalUrl,
  })
})

export default app
