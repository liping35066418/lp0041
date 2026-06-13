import type { Order, TeamActivity } from '../types/index.js'
import { OrderStatus, ActivityStatus, UserRole } from '../types/index.js'
import OrderRepo from '../repositories/OrderRepo.js'
import TeamRepo from '../repositories/TeamRepo.js'
import db from '../lib/db.js'
import logger, { auditLog } from '../lib/logger.js'

type OrderTransition = {
  from: OrderStatus
  to: OrderStatus
  requireAdmin?: boolean
}

type ActivityTransition = {
  from: ActivityStatus
  to: ActivityStatus
}

const ORDER_TRANSITIONS: OrderTransition[] = [
  { from: OrderStatus.PENDING_PAYMENT, to: OrderStatus.PAID },
  { from: OrderStatus.PENDING_PAYMENT, to: OrderStatus.CANCELLED },
  { from: OrderStatus.PAID, to: OrderStatus.RENTING },
  { from: OrderStatus.PAID, to: OrderStatus.REFUNDED },
  { from: OrderStatus.RENTING, to: OrderStatus.PENDING_RETURN },
  { from: OrderStatus.PENDING_RETURN, to: OrderStatus.INSPECTING },
  { from: OrderStatus.INSPECTING, to: OrderStatus.COMPLETED },
  { from: OrderStatus.INSPECTING, to: OrderStatus.COMPENSATING },
  { from: OrderStatus.COMPENSATING, to: OrderStatus.COMPLETED },
]

const ACTIVITY_TRANSITIONS: ActivityTransition[] = [
  { from: ActivityStatus.RECRUITING, to: ActivityStatus.CONFIRMED },
  { from: ActivityStatus.RECRUITING, to: ActivityStatus.CANCELLED },
  { from: ActivityStatus.CONFIRMED, to: ActivityStatus.COMPLETED },
]

const FINAL_ORDER_STATUSES = new Set<OrderStatus>([
  OrderStatus.COMPLETED,
  OrderStatus.CANCELLED,
  OrderStatus.REFUNDED,
])

class StateMachineService {
  private isValidOrderTransition(
    from: OrderStatus,
    to: OrderStatus,
    isAdmin: boolean,
  ): { valid: boolean; reason?: string } {
    if (FINAL_ORDER_STATUSES.has(from) && from === to) {
      return { valid: true }
    }

    if (FINAL_ORDER_STATUSES.has(from)) {
      return { valid: false, reason: `订单已处于终态 ${from}，无法再变更状态` }
    }

    if (to === OrderStatus.CANCELLED) {
      if (!isAdmin) {
        if (from === OrderStatus.PENDING_PAYMENT) {
          return { valid: true }
        }
        return { valid: false, reason: '取消订单需要管理员权限' }
      }
      return { valid: true }
    }

    const transition = ORDER_TRANSITIONS.find((t) => t.from === from && t.to === to)
    if (!transition) {
      return {
        valid: false,
        reason: `不允许的状态流转：${from} → ${to}`,
      }
    }

    if (transition.requireAdmin && !isAdmin) {
      return { valid: false, reason: '此操作需要管理员权限' }
    }

    return { valid: true }
  }

  transitionOrder(
    orderId: string,
    fromStatus: OrderStatus,
    toStatus: OrderStatus,
    operator?: { id: number; role: UserRole },
  ): {
    success: boolean
    order?: Order
    error?: string
  } {
    const order = OrderRepo.getOrderById(orderId)
    if (!order) {
      return { success: false, error: '订单不存在' }
    }

    if (order.status !== fromStatus) {
      return {
        success: false,
        error: `订单状态不匹配：当前为 ${order.status}，预期为 ${fromStatus}`,
      }
    }

    const isAdmin = operator?.role === UserRole.ADMIN
    const validation = this.isValidOrderTransition(fromStatus, toStatus, isAdmin)

    if (!validation.valid) {
      logger.warn(`[StateMachine] 订单状态流转被拒绝: ${orderId} ${fromStatus}→${toStatus}`, {
        reason: validation.reason,
        operator,
      })
      return { success: false, error: validation.reason }
    }

    const updated = OrderRepo.updateOrderStatus(orderId, toStatus)
    if (!updated) {
      return { success: false, error: '更新订单状态失败' }
    }

    auditLog('ORDER_STATUS_TRANSITION', {
      orderId,
      fromStatus,
      toStatus,
      operatorId: operator?.id,
    })

    const refreshed = OrderRepo.getOrderById(orderId)
    return { success: true, order: refreshed ?? undefined }
  }

  private isValidActivityTransition(
    from: ActivityStatus,
    to: ActivityStatus,
  ): { valid: boolean; reason?: string } {
    const finalStatuses = new Set([ActivityStatus.COMPLETED, ActivityStatus.CANCELLED])
    if (finalStatuses.has(from) && from === to) {
      return { valid: true }
    }
    if (finalStatuses.has(from)) {
      return { valid: false, reason: `活动已处于终态 ${from}，无法再变更状态` }
    }

    const transition = ACTIVITY_TRANSITIONS.find((t) => t.from === from && t.to === to)
    if (!transition) {
      return {
        valid: false,
        reason: `不允许的活动状态流转：${from} → ${to}`,
      }
    }

    return { valid: true }
  }

  transitionActivity(
    activityId: number,
    fromStatus: ActivityStatus,
    toStatus: ActivityStatus,
    operator?: { id: number; role: UserRole },
  ): {
    success: boolean
    activity?: TeamActivity
    error?: string
  } {
    const activity = TeamRepo.getActivityDetail(activityId)
    if (!activity) {
      return { success: false, error: '活动不存在' }
    }

    if (activity.status !== fromStatus) {
      return {
        success: false,
        error: `活动状态不匹配：当前为 ${activity.status}，预期为 ${fromStatus}`,
      }
    }

    const validation = this.isValidActivityTransition(fromStatus, toStatus)
    if (!validation.valid) {
      logger.warn(
        `[StateMachine] 活动状态流转被拒绝: ${activityId} ${fromStatus}→${toStatus}`,
        { reason: validation.reason, operator },
      )
      return { success: false, error: validation.reason }
    }

    if (toStatus === ActivityStatus.CONFIRMED) {
      const result = TeamRepo.confirmActivity(activityId)
      if (!result.success) {
        return { success: false, error: '确认成行失败' }
      }
    } else {
      const tx = db.transaction(() => {
        db.prepare("UPDATE team_activity SET status = ? WHERE id = ?").run(toStatus, activityId)
      })
      tx()
    }

    auditLog('ACTIVITY_STATUS_TRANSITION', {
      activityId,
      fromStatus,
      toStatus,
      operatorId: operator?.id,
    })

    const refreshed = TeamRepo.getActivityDetail(activityId)
    return {
      success: true,
      activity: refreshed ? { ...refreshed, route: refreshed.route } as TeamActivity : undefined,
    }
  }

  getAllOrderTransitions(): OrderTransition[] {
    return [...ORDER_TRANSITIONS]
  }

  getAllActivityTransitions(): ActivityTransition[] {
    return [...ACTIVITY_TRANSITIONS]
  }

  getNextOrderStatuses(current: OrderStatus, isAdmin: boolean = false): OrderStatus[] {
    if (FINAL_ORDER_STATUSES.has(current)) return []
    const next: OrderStatus[] = []
    for (const t of ORDER_TRANSITIONS) {
      if (t.from === current) {
        if (t.requireAdmin && !isAdmin) continue
        next.push(t.to)
      }
    }
    if (isAdmin && !next.includes(OrderStatus.CANCELLED)) {
      next.push(OrderStatus.CANCELLED)
    }
    return next
  }

  getNextActivityStatuses(current: ActivityStatus): ActivityStatus[] {
    const finalStatuses = new Set([ActivityStatus.COMPLETED, ActivityStatus.CANCELLED])
    if (finalStatuses.has(current)) return []
    return ACTIVITY_TRANSITIONS.filter((t) => t.from === current).map((t) => t.to)
  }
}

export default new StateMachineService()
