import { Router, type Response } from 'express'
import { z } from 'zod'
import { authMiddleware, adminMiddleware } from '../middleware/auth.js'
import type { AuthRequest } from '../middleware/auth.js'
import { success, fail, error, notFound, ok } from '../lib/response.js'
import TeamRepo from '../repositories/TeamRepo.js'
import TeamService from '../services/TeamService.js'
import type { ActivityStatus, UserRole, Participant } from '../types/index.js'
import logger from '../lib/logger.js'

const router = Router()

const participantSchema = z.object({
  name: z.string().min(1, '参与者姓名不能为空'),
  idCard: z.string().min(15, '身份证号格式不正确'),
  phone: z.string().min(11, '手机号格式不正确'),
  emergencyContact: z.string().optional(),
})

const enrollSchema = z.object({
  contactName: z.string().min(1, '联系人姓名不能为空'),
  contactPhone: z.string().min(11, '手机号格式不正确'),
  participants: z.array(participantSchema).min(1, '至少需要填写1位参与者'),
  couponCode: z.string().optional(),
  depositRatio: z.number().min(0).max(1).optional(),
})

router.get('/routes', async (_req: AuthRequest, res: Response) => {
  try {
    const routes = TeamRepo.listRoutes()
    success(res, routes)
  } catch (err) {
    error(res, err)
  }
})

router.get('/routes/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10)
    if (isNaN(id)) {
      fail(res, '无效的线路ID')
      return
    }
    const route = TeamRepo.getRouteDetail(id)
    if (!route) {
      notFound(res, '线路')
      return
    }
    success(res, route)
  } catch (err) {
    error(res, err)
  }
})

router.get('/activities', async (req: AuthRequest, res: Response) => {
  try {
    const status = (req.query.status as string) as ActivityStatus | undefined
    const activities = TeamRepo.listActivities(status)
    success(res, activities)
  } catch (err) {
    error(res, err)
  }
})

router.get('/activities/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10)
    if (isNaN(id)) {
      fail(res, '无效的活动ID')
      return
    }
    const activity = TeamRepo.getActivityDetail(id)
    if (!activity) {
      notFound(res, '活动')
      return
    }
    success(res, activity)
  } catch (err) {
    error(res, err)
  }
})

router.post(
  '/activities/:id/enroll',
  authMiddleware(true),
  async (req: AuthRequest, res: Response) => {
    try {
      const activityId = parseInt(req.params.id, 10)
      if (isNaN(activityId)) {
        fail(res, '无效的活动ID')
        return
      }

      const parsed = enrollSchema.safeParse(req.body)
      if (!parsed.success) {
        fail(res, `参数错误: ${parsed.error.errors[0].message}`)
        return
      }

      const userId = req.user!.id
      const enrollData = parsed.data as {
        contactName: string
        contactPhone: string
        participants: Participant[]
        couponCode?: string
        depositRatio?: number
      }
      const result = await TeamService.enrollActivity(userId, activityId, enrollData)

      if (!result.success) {
        fail(res, result.error || '报名失败')
        return
      }

      logger.info('[API] 团建活动报名成功', {
        activityId,
        userId,
        enrollmentId: result.enrollment?.id,
        orderId: result.order?.id,
      })

      success(
        res,
        {
          enrollment: result.enrollment,
          order: result.order,
        },
        201,
      )
    } catch (err) {
      error(res, err)
    }
  },
)

router.get(
  '/activities/:id/roster',
  authMiddleware(true),
  adminMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const activityId = parseInt(req.params.id, 10)
      if (isNaN(activityId)) {
        fail(res, '无效的活动ID')
        return
      }

      const activity = TeamRepo.getActivityDetail(activityId)
      if (!activity) {
        notFound(res, '活动')
        return
      }

      const enrollments = TeamRepo.listEnrollments(activityId)
      success(res, {
        activity,
        enrollments,
        totalParticipants: enrollments.reduce(
          (acc, e) => acc + e.participants.length,
          0,
        ),
      })
    } catch (err) {
      error(res, err)
    }
  },
)

router.post(
  '/activities/:id/confirm',
  authMiddleware(true),
  adminMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const activityId = parseInt(req.params.id, 10)
      if (isNaN(activityId)) {
        fail(res, '无效的活动ID')
        return
      }

      const operator = { id: req.user!.id, role: req.user!.role as UserRole }
      const result = TeamService.confirmActivityByAdmin(activityId, operator)

      if (!result.success) {
        fail(res, result.error || '确认成行失败')
        return
      }

      ok(res, `活动已确认成行，共更新 ${result.updatedOrders ?? 0} 个关联订单`)
    } catch (err) {
      error(res, err)
    }
  },
)

router.get('/coupons', async (req: AuthRequest, res: Response) => {
  try {
    const validOnly = req.query.validOnly === 'true'
    const coupons = TeamRepo.listCoupons(validOnly)
    success(res, coupons)
  } catch (err) {
    error(res, err)
  }
})

router.get('/packages', async (req: AuthRequest, res: Response) => {
  try {
    const validOnly = req.query.validOnly === 'true'
    const packages = TeamRepo.listPackages(validOnly)
    success(res, packages)
  } catch (err) {
    error(res, err)
  }
})

export default router
