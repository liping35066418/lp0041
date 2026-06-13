import type { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { logger } from '../lib/logger.js'

export interface JwtPayload {
  id: number
  phone: string
  role: 'user' | 'admin'
}

export interface AuthRequest extends Request {
  user?: JwtPayload
}

const JWT_SECRET = process.env.JWT_SECRET || 'outdoor-rental-secret-key-please-change-in-production-2024'
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d'

export function signToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions)
}

export function verifyToken(token: string): JwtPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload
    return decoded
  } catch (err) {
    logger.warn(`JWT verify failed: ${(err as Error).message}`)
    return null
  }
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization
  if (!authHeader) return null

  const parts = authHeader.split(' ')
  if (parts.length !== 2 || parts[0] !== 'Bearer') return null

  return parts[1]
}

export function auth(req: AuthRequest, res: Response, next: NextFunction): void {
  const token = extractToken(req)

  if (!token) {
    res.status(401).json({
      success: false,
      error: '未登录，请先登录',
      code: 'UNAUTHORIZED',
    })
    return
  }

  const payload = verifyToken(token)
  if (!payload) {
    res.status(401).json({
      success: false,
      error: '登录已过期，请重新登录',
      code: 'TOKEN_EXPIRED',
    })
    return
  }

  req.user = payload
  next()
}

export function authOptional(req: AuthRequest, res: Response, next: NextFunction): void {
  const token = extractToken(req)
  if (token) {
    const payload = verifyToken(token)
    if (payload) {
      req.user = payload
    }
  }
  next()
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: '未登录',
      code: 'UNAUTHORIZED',
    })
    return
  }

  if (req.user.role !== 'admin') {
    logger.warn(`[Auth] Admin access denied for user ${req.user.id}, role=${req.user.role}`)
    res.status(403).json({
      success: false,
      error: '需要管理员权限',
      code: 'FORBIDDEN',
    })
    return
  }

  next()
}

export function requireRole(...roles: Array<'user' | 'admin'>) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: '未登录',
        code: 'UNAUTHORIZED',
      })
      return
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: '权限不足',
        code: 'FORBIDDEN',
      })
      return
    }

    next()
  }
}

export const authMiddleware = (required: boolean = true) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (required) {
      auth(req, res, next)
    } else {
      authOptional(req, res, next)
    }
  }
}

export const adminMiddleware = (req: AuthRequest, res: Response, next: NextFunction): void => {
  requireAdmin(req, res, next)
}
