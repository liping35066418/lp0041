import { Router, type Request, type Response } from 'express'
import rateLimit from 'express-rate-limit'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import db from '../lib/db.js'
import { signToken, authMiddleware } from '../middleware/auth.js'
import type { AuthRequest } from '../middleware/auth.js'
import { success, fail, error, ok } from '../lib/response.js'
import { UserRole } from '../types/index.js'
import type { User } from '../types/index.js'
import logger, { auditLog } from '../lib/logger.js'

const router = Router()

const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: { success: false, error: '登录尝试过于频繁，请稍后再试' },
})

const registerSchema = z.object({
  phone: z.string().min(5, '账号长度不足'),
  password: z.string().min(6, '密码长度至少6位'),
  nickname: z.string().optional(),
  companyName: z.string().optional(),
})

const loginSchema = z.object({
  phone: z.string().min(1, '账号不能为空'),
  password: z.string().min(1, '密码不能为空'),
})

function sanitizeUser(user: {
  id: number
  phone: string
  nickname: string
  role: string
  company_name?: string
  created_at: string
}): Omit<User, 'passwordHash'> {
  return {
    id: user.id,
    phone: user.phone,
    nickname: user.nickname,
    role: user.role as UserRole,
    companyName: user.company_name ?? undefined,
    createdAt: user.created_at,
  }
}

router.post(
  '/login',
  loginLimiter,
  async (req: Request, res: Response) => {
    try {
      const parsed = loginSchema.safeParse(req.body)
      if (!parsed.success) {
        fail(res, `参数错误: ${parsed.error.errors[0].message}`)
        return
      }

      const { phone, password } = parsed.data

      const userRow = db
        .prepare('SELECT * FROM user_account WHERE phone = ?')
        .get(phone) as
        | {
            id: number
            phone: string
            password_hash: string
            nickname: string
            role: string
            company_name?: string
            created_at: string
          }
        | undefined

      if (!userRow) {
        fail(res, '账号或密码错误', 401)
        return
      }

      const valid = bcrypt.compareSync(password, userRow.password_hash)
      if (!valid) {
        fail(res, '账号或密码错误', 401)
        return
      }

      const user = sanitizeUser(userRow)
      const token = signToken({ id: user.id, phone: user.phone, role: user.role })

      auditLog('USER_LOGIN', { userId: user.id, phone: user.phone })
      logger.info('[Auth] 用户登录成功', { userId: user.id, phone: user.phone })

      success(res, {
        token,
        user,
      })
    } catch (err) {
      error(res, err)
    }
  },
)

router.post('/register', async (req: Request, res: Response) => {
  try {
    const parsed = registerSchema.safeParse(req.body)
    if (!parsed.success) {
      fail(res, `参数错误: ${parsed.error.errors[0].message}`)
      return
    }

    const { phone, password, nickname, companyName } = parsed.data

    const existing = db
      .prepare('SELECT id FROM user_account WHERE phone = ?')
      .get(phone) as { id: number } | undefined
    if (existing) {
      fail(res, '该手机号已注册')
      return
    }

    const passwordHash = bcrypt.hashSync(password, 10)
    const finalNickname = nickname?.trim() || `用户${phone.slice(-4)}`

    const stmt = db.prepare(
      `INSERT INTO user_account (phone, password_hash, nickname, role, company_name)
       VALUES (?, ?, ?, 'user', ?)`,
    )
    const info = stmt.run(phone, passwordHash, finalNickname, companyName ?? null)

    const userRow = db
      .prepare('SELECT * FROM user_account WHERE id = ?')
      .get(info.lastInsertRowid) as {
      id: number
      phone: string
      password_hash: string
      nickname: string
      role: string
      company_name?: string
      created_at: string
    }

    const user = sanitizeUser(userRow)
    const token = signToken({ id: user.id, phone: user.phone, role: user.role })

    auditLog('USER_REGISTER', { userId: user.id, phone: user.phone })
    logger.info('[Auth] 用户注册成功', { userId: user.id, phone: user.phone })

    success(
      res,
      {
        token,
        user,
      },
      201,
    )
  } catch (err) {
    error(res, err)
  }
})

router.get('/me', authMiddleware(true), async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id
    const userRow = db
      .prepare('SELECT * FROM user_account WHERE id = ?')
      .get(userId) as
      | {
          id: number
          phone: string
          password_hash: string
          nickname: string
          role: string
          company_name?: string
          created_at: string
        }
      | undefined

    if (!userRow) {
      fail(res, '用户不存在', 404)
      return
    }

    const user = sanitizeUser(userRow)
    success(res, { user })
  } catch (err) {
    error(res, err)
  }
})

router.post('/logout', authMiddleware(false), async (_req: Request, res: Response) => {
  try {
    ok(res, '已退出登录')
  } catch (err) {
    error(res, err)
  }
})

export default router
