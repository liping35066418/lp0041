import { Router, type Response } from 'express'
import rateLimit from 'express-rate-limit'
import { z } from 'zod'
import { authMiddleware, adminMiddleware } from '../middleware/auth.js'
import type { AuthRequest } from '../middleware/auth.js'
import { success, fail, error, successWithPagination, notFound, ok } from '../lib/response.js'
import OrderService from '../services/OrderService.js'
import OrderRepo from '../repositories/OrderRepo.js'
import StateMachineService from '../services/StateMachineService.js'
import type { OrderStatus, DamageLevel, OrderItem } from '../types/index.js'
import { UserRole } from '../types/index.js'
import logger from '../lib/logger.js'

const router = Router()

const createOrderLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: { success: false, error: '创建订单过于频繁，请稍后再试' },
})

const orderItemSchema = z.object({
  type: z.enum(['rental', 'team_package', 'individual_rental']),
  skuId: z.number().optional(),
  activityId: z.number().optional(),
  packageId: z.number().optional(),
  quantity: z.number().int().positive(),
  startDate: z.string(),
  endDate: z.string(),
  days: z.number().int().positive(),
  unitPrice: z.number().nonnegative().optional(),
  subtotal: z.number().nonnegative().optional(),
})

const previewSchema = z.object({
  items: z.array(orderItemSchema).min(1),
  couponCode: z.string().optional(),
  depositRatio: z.number().min(0).max(1).optional(),
})

const statusSchema = z.object({
  fromStatus: z.string(),
  toStatus: z.string(),
})

const compensateSchema = z.object({
  items: z.array(
    z.object({
      skuId: z.number().int().positive(),
      damageLevel: z.enum(['none', 'minor', 'moderate', 'severe', 'total']),
      description: z.string().optional(),
    }),
  ),
})

router.get('/', authMiddleware(true), async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.role === UserRole.ADMIN ? undefined : req.user?.id
    const status = (req.query.status as string) as OrderStatus | undefined
    const page = parseInt(req.query.page as string, 10) || 1
    const pageSize = parseInt(req.query.pageSize as string, 10) || 20

    const { orders, total } = OrderRepo.listOrders({
      userId,
      status,
      page,
      pageSize,
    })

    successWithPagination(res, orders, page, pageSize, total)
  } catch (err) {
    error(res, err)
  }
})

router.get(
  '/overdue',
  authMiddleware(true),
  adminMiddleware,
  async (_req: AuthRequest, res: Response) => {
    try {
      const today = new Date().toISOString().slice(0, 10)
      const orders = OrderRepo.getOverdueOrders(today)
      success(res, orders)
    } catch (err) {
      error(res, err)
    }
  },
)

router.get('/:id', authMiddleware(true), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const isAdmin = req.user?.role === UserRole.ADMIN
    const userId = isAdmin ? undefined : req.user?.id

    const result = OrderService.getOrderDetail(id, userId)
    if (result.error) {
      if (result.error === '订单不存在') {
        notFound(res, '订单')
      } else {
        fail(res, result.error, 403)
      }
      return
    }

    const rentalPeriods = OrderRepo.getRentalPeriods(id)
    const compensations = OrderRepo.getCompensations(id)

    success(res, {
      order: result.order,
      rentalPeriods,
      compensations,
    })
  } catch (err) {
    error(res, err)
  }
})

router.post('/preview', authMiddleware(true), async (req: AuthRequest, res: Response) => {
  try {
    const parsed = previewSchema.safeParse(req.body)
    if (!parsed.success) {
      fail(res, `参数错误: ${parsed.error.errors[0].message}`)
      return
    }

    const body = parsed.data as {
      items: OrderItem[]
      couponCode?: string
      depositRatio?: number
    }
    const result = OrderService.previewOrder(body)
    success(res, result)
  } catch (err) {
    error(res, err)
  }
})

router.post(
  '/',
  authMiddleware(true),
  createOrderLimiter,
  async (req: AuthRequest, res: Response) => {
    try {
      const parsed = previewSchema.safeParse(req.body)
      if (!parsed.success) {
        fail(res, `参数错误: ${parsed.error.errors[0].message}`)
        return
      }

      const userId = req.user!.id
      const body = parsed.data as {
        items: OrderItem[]
        couponCode?: string
        depositRatio?: number
      }
      const result = await OrderService.createOrder(userId, body)

      if (!result.success) {
        fail(res, result.error || '创建订单失败')
        return
      }

      logger.info('[API] 订单创建成功', {
        orderId: result.order?.id,
        orderNo: result.order?.orderNo,
        userId,
      })

      success(res, result.order, 201)
    } catch (err) {
      error(res, err)
    }
  },
)

router.patch(
  '/:id/status',
  authMiddleware(true),
  async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params
      const parsed = statusSchema.safeParse(req.body)
      if (!parsed.success) {
        fail(res, `参数错误: ${parsed.error.errors[0].message}`)
        return
      }

      const order = OrderRepo.getOrderById(id)
      if (!order) {
        notFound(res, '订单')
        return
      }

      if (req.user?.role !== UserRole.ADMIN && order.userId !== req.user?.id) {
        fail(res, '无权操作此订单', 403)
        return
      }

      const operator = req.user
        ? { id: req.user.id, role: req.user.role as UserRole }
        : undefined

      const result = StateMachineService.transitionOrder(
        id,
        parsed.data.fromStatus as OrderStatus,
        parsed.data.toStatus as OrderStatus,
        operator,
      )

      if (!result.success) {
        fail(res, result.error || '状态流转失败')
        return
      }

      ok(res, '订单状态更新成功')
    } catch (err) {
      error(res, err)
    }
  },
)

router.post('/:id/return', authMiddleware(true), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const order = OrderRepo.getOrderById(id)
    if (!order) {
      notFound(res, '订单')
      return
    }

    if (req.user?.role !== UserRole.ADMIN && order.userId !== req.user?.id) {
      fail(res, '无权操作此订单', 403)
      return
    }

    const operator = req.user
      ? { id: req.user.id, role: req.user.role as UserRole }
      : undefined

    const result = OrderService.processReturn(id, operator)
    if (!result.success) {
      fail(res, result.error || '归还申请失败')
      return
    }

    success(res, {
      message: '归还申请已提交',
      overdueFee: result.order?.overdueFee ?? 0,
      actualReturnDate: result.order?.actualReturnDate,
    })
  } catch (err) {
    error(res, err)
  }
})

router.post(
  '/:id/compensate',
  authMiddleware(true),
  adminMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params
      const order = OrderRepo.getOrderById(id)
      if (!order) {
        notFound(res, '订单')
        return
      }

      const parsed = compensateSchema.safeParse(req.body)
      if (!parsed.success) {
        fail(res, `参数错误: ${parsed.error.errors[0].message}`)
        return
      }

      const operator = req.user
        ? { id: req.user.id, role: req.user.role as UserRole }
        : undefined

      const items = parsed.data.items as Array<{
        skuId: number
        damageLevel: DamageLevel
        description?: string
      }>
      const result = OrderService.processCompensation(id, items, operator)

      if (!result.success) {
        fail(res, result.error || '赔付处理失败')
        return
      }

      success(res, {
        message: '赔付处理完成',
        totalCompensation: result.totalCompensation,
        records: result.records,
        order: result.order,
      })
    } catch (err) {
      error(res, err)
    }
  },
)

export default router
