import { randomUUID } from 'crypto'
import dayjs from 'dayjs'
import type {
  Enrollment,
  Order,
  OrderItem,
  Participant,
  TeamActivity,
  PaymentSplit,
  DiscountApplied,
  PricingRequest,
} from '../types/index.js'
import { ActivityStatus, UserRole, OrderStatus as OStatus } from '../types/index.js'
import TeamRepo from '../repositories/TeamRepo.js'
import OrderRepo from '../repositories/OrderRepo.js'
import PricingService from './PricingService.js'
import StateMachineService from './StateMachineService.js'
import { generateActivityLockKey, acquireLockWithRetry, releaseLocks } from '../lib/lock.js'
import logger, { auditLog } from '../lib/logger.js'

export interface EnrollRequest {
  contactName: string
  contactPhone: string
  participants: Participant[]
  couponCode?: string
  depositRatio?: number
}

function generateOrderNo(): string {
  const now = dayjs()
  const prefix = now.format('YYYYMMDDHHmmss')
  const suffix = Math.floor(1000 + Math.random() * 9000).toString()
  return `TEAM${prefix}${suffix}`
}

class TeamService {
  async enrollActivity(
    userId: number,
    activityId: number,
    req: EnrollRequest,
  ): Promise<{
    success: boolean
    enrollment?: Enrollment
    order?: Order
    error?: string
  }> {
    const lockKey = generateActivityLockKey(activityId)
    const lockHolder = await acquireLockWithRetry(lockKey, 30000, 5)

    if (!lockHolder) {
      return { success: false, error: '系统繁忙，请稍后重试' }
    }

    const heldLocks = [{ key: lockKey, holder: lockHolder }]

    try {
      const activity = TeamRepo.getActivityDetail(activityId)
      if (!activity) {
        return { success: false, error: '活动不存在' }
      }

      if (activity.status !== ActivityStatus.RECRUITING) {
        return { success: false, error: `活动状态为 ${activity.status}，无法报名` }
      }

      const peopleCount = req.participants.length
      if (peopleCount === 0) {
        return { success: false, error: '至少需要填写1位参与者' }
      }

      if (activity.enrolledCount + peopleCount > activity.maxPeople) {
        return {
          success: false,
          error: `名额不足，剩余 ${activity.maxPeople - activity.enrolledCount} 个名额`,
        }
      }

      const deadline = dayjs(activity.deadline.replace(' ', 'T'))
      if (dayjs().isAfter(deadline)) {
        return { success: false, error: '报名已截止' }
      }

      const orderId = randomUUID()
      const orderNo = generateOrderNo()

      const orderItem: OrderItem = {
        type: 'team_package',
        activityId,
        quantity: peopleCount,
        startDate: activity.startDate,
        endDate: activity.endDate,
        days: activity.route?.days ?? dayjs(activity.endDate).diff(dayjs(activity.startDate), 'day') + 1,
        unitPrice: activity.route?.basePrice ?? 0,
        subtotal: (activity.route?.basePrice ?? 0) * peopleCount,
      }

      const pricingReq: PricingRequest = {
        items: [orderItem],
        couponCode: req.couponCode,
        userId,
        depositRatio: req.depositRatio,
      }
      const pricing = PricingService.calculatePricing(pricingReq)

      const paymentSplit: PaymentSplit = {
        depositAmount: pricing.depositAmount,
        finalAmount: pricing.finalAmount,
        depositPaid: false,
        finalPaid: false,
      }

      const txResult = OrderRepo.transaction((tx) => {
        const countResult = tx
          .prepare(
            `UPDATE team_activity 
             SET enrolled_count = enrolled_count + ? 
             WHERE id = ? AND enrolled_count + ? <= max_people AND status = 'recruiting'`,
          )
          .run(peopleCount, activityId, peopleCount)
        if (countResult.changes === 0) {
          throw new Error('活动名额更新失败')
        }

        const order = OrderRepo.createOrder(tx, {
          id: orderId,
          userId,
          orderNo,
          items: [orderItem],
          totalAmount: pricing.finalTotal,
          discountAmount: pricing.packageDiscount + pricing.couponDiscount,
          discounts: pricing.discounts as DiscountApplied[],
          paymentSplit,
          rentalDepositTotal: 0,
        })

        const enrollment = TeamRepo.createEnrollment({
          activityId,
          orderId,
          contactName: req.contactName,
          contactPhone: req.contactPhone,
          participants: req.participants,
        })

        if (pricing.couponId !== undefined) {
          tx.prepare(
            'UPDATE coupon SET used_count = used_count + 1 WHERE id = ? AND used_count < max_count',
          ).run(pricing.couponId)
          tx.prepare('INSERT INTO order_coupon (coupon_id, order_id) VALUES (?, ?)').run(
            pricing.couponId,
            orderId,
          )
        }

        return { order, enrollment }
      })

      const updatedActivity = TeamRepo.getActivityDetail(activityId)
      if (
        updatedActivity &&
        updatedActivity.enrolledCount >= updatedActivity.minPeople &&
        updatedActivity.status === ActivityStatus.RECRUITING
      ) {
        setTimeout(() => {
          this.checkAndConfirmIfFull(activityId).catch(() => {})
        }, 100)
      }

      auditLog('ACTIVITY_ENROLL', {
        activityId,
        userId,
        peopleCount,
        orderId,
      })

      return {
        success: true,
        enrollment: txResult.enrollment,
        order: txResult.order,
      }
    } catch (err) {
      logger.error('[TeamService] 报名失败', {
        activityId,
        userId,
        error: err instanceof Error ? err.message : String(err),
      })
      return {
        success: false,
        error: err instanceof Error ? err.message : '报名失败',
      }
    } finally {
      releaseLocks(heldLocks)
    }
  }

  async checkAndConfirmIfFull(activityId: number): Promise<{
    success: boolean
    confirmed: boolean
    message?: string
  }> {
    const lockKey = generateActivityLockKey(activityId)
    const lockHolder = await acquireLockWithRetry(lockKey, 30000, 3)
    if (!lockHolder) {
      return { success: false, confirmed: false, message: '无法获取锁' }
    }

    try {
      const activity = TeamRepo.getActivityDetail(activityId)
      if (!activity) {
        return { success: false, confirmed: false, message: '活动不存在' }
      }

      if (activity.status !== ActivityStatus.RECRUITING) {
        return { success: true, confirmed: false, message: `活动已处于 ${activity.status} 状态` }
      }

      if (activity.enrolledCount < activity.minPeople) {
        return {
          success: true,
          confirmed: false,
          message: `当前 ${activity.enrolledCount} 人，未达到成团标准 ${activity.minPeople} 人`,
        }
      }

      const result = TeamRepo.confirmActivity(activityId)
      if (!result.success) {
        return { success: false, confirmed: false, message: '确认成行操作失败' }
      }

      auditLog('ACTIVITY_CONFIRMED', {
        activityId,
        enrolledCount: activity.enrolledCount,
        updatedOrders: result.updatedOrders,
      })

      logger.info('[TeamService] 活动已成团', {
        activityId,
        enrolledCount: activity.enrolledCount,
      })

      return {
        success: true,
        confirmed: true,
        message: `活动已成团，共 ${activity.enrolledCount} 人`,
      }
    } finally {
      releaseLocks([{ key: lockKey, holder: lockHolder }])
    }
  }

  autoCancelExpired(): Array<{
    activityId: number
    activityName?: string
    refundedOrders: string[]
  }> {
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss')
    const expiredActivities = TeamRepo.getExpiredRecruitingActivities(now)
    const results: Array<{
      activityId: number
      activityName?: string
      refundedOrders: string[]
    }> = []

    for (const activity of expiredActivities) {
      if (activity.enrolledCount < activity.minPeople) {
        const refundedOrders = TeamRepo.cancelActivity(activity.id)
        const detail = TeamRepo.getActivityDetail(activity.id)
        results.push({
          activityId: activity.id,
          activityName: detail?.route?.name,
          refundedOrders,
        })

        auditLog('ACTIVITY_AUTO_CANCELLED', {
          activityId: activity.id,
          enrolledCount: activity.enrolledCount,
          refundedCount: refundedOrders.length,
        })

        logger.warn('[TeamService] 活动未成团自动取消', {
          activityId: activity.id,
          enrolledCount: activity.enrolledCount,
        })
      }
    }

    return results
  }

  confirmActivityByAdmin(
    activityId: number,
    operator: { id: number; role: UserRole },
  ): {
    success: boolean
    activity?: TeamActivity
    updatedOrders?: number
    error?: string
  } {
    if (operator.role !== UserRole.ADMIN) {
      return { success: false, error: '需要管理员权限' }
    }

    const activity = TeamRepo.getActivityDetail(activityId)
    if (!activity) {
      return { success: false, error: '活动不存在' }
    }

    const result = StateMachineService.transitionActivity(
      activityId,
      activity.status as ActivityStatus,
      ActivityStatus.CONFIRMED,
      operator,
    )

    if (!result.success) {
      return { success: false, error: result.error }
    }

    const confirmResult = TeamRepo.confirmActivity(activityId)

    auditLog('ACTIVITY_ADMIN_CONFIRM', {
      activityId,
      operatorId: operator.id,
      updatedOrders: confirmResult.updatedOrders,
    })

    return {
      success: true,
      activity: result.activity,
      updatedOrders: confirmResult.updatedOrders,
    }
  }
}

export default new TeamService()
