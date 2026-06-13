import { randomUUID } from 'crypto'
import dayjs from 'dayjs'
import type Database from 'better-sqlite3'
import db from '../lib/db.js'
import type {
  Order,
  OrderItem,
  PricingRequest,
  PricingResult,
  PaymentSplit,
  DiscountApplied,
  OrderStatus,
  AvailabilityRequest,
  Compensation,
} from '../types/index.js'
import {
  acquireLockWithRetry,
  releaseLocks,
  generateOrderLockKey,
} from '../lib/lock.js'
import OrderRepo from '../repositories/OrderRepo.js'
import PricingService from './PricingService.js'
import AvailabilityService from './AvailabilityService.js'
import StateMachineService from './StateMachineService.js'
import { DamageLevel, UserRole, OrderStatus as OStatus } from '../types/index.js'
import logger from '../lib/logger.js'

export interface PreviewOrderRequest {
  items: OrderItem[]
  couponCode?: string
  depositRatio?: number
}

export interface CreateOrderRequest {
  items: OrderItem[]
  couponCode?: string
  depositRatio?: number
}

export interface PreviewResult {
  pricing: PricingResult & { discounts: DiscountApplied[] }
  availability: {
    allAvailable: boolean
    details: Array<{
      skuId?: number
      activityId?: number
      available: boolean
      conflictDates?: string[]
      maxAvailable?: number
    }>
  }
}

export interface CompensationItem {
  skuId: number
  damageLevel: DamageLevel
  description?: string
}

const DAMAGE_RATIO_MAP: Record<DamageLevel, number> = {
  [DamageLevel.NONE]: 0,
  [DamageLevel.MINOR]: 0.1,
  [DamageLevel.MODERATE]: 0.4,
  [DamageLevel.SEVERE]: 0.8,
  [DamageLevel.TOTAL]: 1.0,
}

function generateOrderNo(): string {
  const now = dayjs()
  const prefix = now.format('YYYYMMDDHHmmss')
  const suffix = Math.floor(1000 + Math.random() * 9000).toString()
  return `ORD${prefix}${suffix}`
}

class OrderService {
  previewOrder(req: PreviewOrderRequest): PreviewResult {
    const pricingReq: PricingRequest = {
      items: req.items,
      couponCode: req.couponCode,
      depositRatio: req.depositRatio,
    }
    const pricing = PricingService.calculatePricing(pricingReq)

    const availabilityDetails: PreviewResult['availability']['details'] = []
    let allAvailable = true

    for (const item of req.items) {
      if ((item.type === 'rental' || item.type === 'individual_rental') && item.skuId !== undefined) {
        const avail = AvailabilityService.checkAvailability({
          skuId: item.skuId,
          startDate: item.startDate,
          endDate: item.endDate,
          quantity: item.quantity,
        })
        availabilityDetails.push({
          skuId: item.skuId,
          available: avail.available,
          conflictDates: avail.conflictDates,
          maxAvailable: avail.maxAvailable,
        })
        if (!avail.available) allAvailable = false
      } else if (item.type === 'team_package' && item.activityId !== undefined) {
        const activity = db
          .prepare('SELECT enrolled_count, max_people, status FROM team_activity WHERE id = ?')
          .get(item.activityId) as {
          enrolled_count: number
          max_people: number
          status: string
        } | undefined
        const canEnroll = activity
          ? activity.status === 'recruiting' && activity.enrolled_count + item.quantity <= activity.max_people
          : false
        availabilityDetails.push({
          activityId: item.activityId,
          available: canEnroll,
          maxAvailable: activity ? activity.max_people - activity.enrolled_count : 0,
        })
        if (!canEnroll) allAvailable = false
      }
    }

    return {
      pricing,
      availability: { allAvailable, details: availabilityDetails },
    }
  }

  async createOrder(
    userId: number,
    req: CreateOrderRequest,
  ): Promise<{
    success: boolean
    order?: Order
    error?: string
  }> {
    const orderId = randomUUID()
    const lockKey = generateOrderLockKey(orderId)
    const lockHolder = await acquireLockWithRetry(lockKey, 30000, 5)

    if (!lockHolder) {
      return { success: false, error: '系统繁忙，请稍后重试' }
    }

    const heldLocks: Array<{ key: string; holder: string }> = [{ key: lockKey, holder: lockHolder }]

    try {
      const preview = this.previewOrder(req)
      if (!preview.availability.allAvailable) {
        return { success: false, error: '库存不足或活动名额已满' }
      }

      const skuAvailRequests: AvailabilityRequest[] = []
      for (const item of req.items) {
        if ((item.type === 'rental' || item.type === 'individual_rental') && item.skuId !== undefined) {
          skuAvailRequests.push({
            skuId: item.skuId,
            startDate: item.startDate,
            endDate: item.endDate,
            quantity: item.quantity,
          })
        }
      }

      const lockKeys = AvailabilityService.batchLockKeys(skuAvailRequests)
      const skuLocks: Array<{ key: string; holder: string | null }> = []
      for (const { key } of lockKeys) {
        const holder = await acquireLockWithRetry(key, 30000, 3)
        skuLocks.push({ key, holder })
        if (holder) {
          heldLocks.push({ key, holder })
        } else {
          return { success: false, error: '库存锁定失败，请稍后重试' }
        }
      }

      const recheck = AvailabilityService.checkBatchAvailability(skuAvailRequests)
      if (!recheck.allAvailable) {
        return { success: false, error: '库存已发生变化，请重新下单' }
      }

      const pricing = preview.pricing
      const orderNo = generateOrderNo()
      const paymentSplit: PaymentSplit = {
        depositAmount: pricing.depositAmount,
        finalAmount: pricing.finalAmount,
        depositPaid: false,
        finalPaid: false,
      }

      const result = OrderRepo.transaction((tx: Database.Database) => {
        for (const item of req.items) {
          if ((item.type === 'rental' || item.type === 'individual_rental') && item.skuId !== undefined) {
            const stmt = tx.prepare(
              'UPDATE equipment_sku SET total_stock = total_stock - ? WHERE id = ? AND total_stock >= ?',
            )
            const res = stmt.run(item.quantity, item.skuId, item.quantity)
            if (res.changes === 0) {
              throw new Error(`SKU ${item.skuId} 库存扣减失败`)
            }
          }

          if (item.type === 'team_package' && item.activityId !== undefined) {
            const stmt = tx.prepare(
              `UPDATE team_activity 
               SET enrolled_count = enrolled_count + ? 
               WHERE id = ? AND enrolled_count + ? <= max_people AND status = 'recruiting'`,
            )
            const res = stmt.run(item.quantity, item.activityId, item.quantity)
            if (res.changes === 0) {
              throw new Error(`活动 ${item.activityId} 报名失败`)
            }
          }
        }

        const order = OrderRepo.createOrder(tx, {
          id: orderId,
          userId,
          orderNo,
          items: req.items,
          totalAmount: pricing.finalTotal,
          discountAmount: pricing.packageDiscount + pricing.couponDiscount,
          discounts: pricing.discounts,
          paymentSplit,
          rentalDepositTotal: pricing.depositTotal,
        })

        if (pricing.couponId !== undefined) {
          const stmt = tx.prepare(
            'UPDATE coupon SET used_count = used_count + 1 WHERE id = ? AND used_count < max_count',
          )
          stmt.run(pricing.couponId)
          tx.prepare('INSERT INTO order_coupon (coupon_id, order_id) VALUES (?, ?)').run(
            pricing.couponId,
            orderId,
          )
        }

        return order
      })

      logger.info('[OrderService] 订单创建成功', { orderId, orderNo, userId })

      return { success: true, order: result }
    } catch (err) {
      logger.error('[OrderService] 创建订单失败', { error: err instanceof Error ? err.message : String(err) })
      return {
        success: false,
        error: err instanceof Error ? err.message : '创建订单失败',
      }
    } finally {
      releaseLocks(heldLocks)
    }
  }

  processReturn(
    orderId: string,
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

    const actualReturnDate = dayjs().format('YYYY-MM-DD')
    let overdueFee = 0

    const periods = OrderRepo.getRentalPeriods(orderId)
    if (periods.length > 0) {
      for (const p of periods) {
        const expected = dayjs(p.endDate)
        const actual = dayjs(actualReturnDate)
        if (actual.isAfter(expected, 'day')) {
          const sku = db.prepare('SELECT daily_price FROM equipment_sku WHERE id = ?').get(p.skuId) as
            | { daily_price: number }
            | undefined
          const dailyPrice = sku?.daily_price ?? 0
          const overdueDays = actual.diff(expected, 'day')
          overdueFee += dailyPrice * 1.5 * overdueDays * p.quantity
        }
      }
    }
    overdueFee = Math.round(overdueFee * 100) / 100

    if (overdueFee > 0) {
      OrderRepo.updateOrderReturnDate(orderId, actualReturnDate, overdueFee)
    }

    return StateMachineService.transitionOrder(
      orderId,
      order.status,
      OStatus.PENDING_RETURN,
      operator,
    )
  }

  calculateOverdueFee(orderId: string, actualReturnDate: string): number {
    const order = OrderRepo.getOrderById(orderId)
    if (!order) return 0

    const periods = OrderRepo.getRentalPeriods(orderId)
    let total = 0

    for (const p of periods) {
      const expected = dayjs(p.endDate)
      const actual = dayjs(actualReturnDate)
      if (actual.isAfter(expected, 'day')) {
        const sku = db.prepare('SELECT daily_price FROM equipment_sku WHERE id = ?').get(p.skuId) as
          | { daily_price: number }
          | undefined
        const dailyPrice = sku?.daily_price ?? 0
        const overdueDays = actual.diff(expected, 'day')
        total += dailyPrice * 1.5 * overdueDays * p.quantity
      }
    }

    return Math.round(total * 100) / 100
  }

  processCompensation(
    orderId: string,
    items: CompensationItem[],
    operator?: { id: number; role: UserRole },
  ): {
    success: boolean
    order?: Order
    totalCompensation: number
    records: Compensation[]
    error?: string
  } {
    const order = OrderRepo.getOrderById(orderId)
    if (!order) {
      return { success: false, totalCompensation: 0, records: [], error: '订单不存在' }
    }

    if (operator?.role !== UserRole.ADMIN) {
      return {
        success: false,
        totalCompensation: 0,
        records: [],
        error: '需要管理员权限',
      }
    }

    let totalCompensation = 0
    const records: Compensation[] = []

    const tx = db.transaction(() => {
      for (const item of items) {
        const sku = db.prepare('SELECT original_price FROM equipment_sku WHERE id = ?').get(
          item.skuId,
        ) as { original_price: number } | undefined
        const ratio = DAMAGE_RATIO_MAP[item.damageLevel] ?? 0
        const amount = Math.round((sku?.original_price ?? 0) * ratio * 100) / 100
        totalCompensation += amount

        const record = OrderRepo.createCompensation({
          orderId,
          skuId: item.skuId,
          damageLevel: item.damageLevel,
          amount,
          description: item.description,
        })
        records.push(record)

        db.prepare(
          `INSERT INTO damage_record (sku_id, order_id, level, description, reported_by)
           VALUES (?, ?, ?, ?, ?)`,
        ).run(item.skuId, orderId, item.damageLevel, item.description ?? null, operator?.id ?? null)
      }
    })

    tx()

    const targetStatus: OrderStatus = totalCompensation > 0 ? OStatus.COMPENSATING : OStatus.COMPLETED

    OrderRepo.updateOrderCompensation(orderId, totalCompensation, targetStatus)

    const updated = OrderRepo.getOrderById(orderId)
    void StateMachineService

    return {
      success: true,
      order: updated ?? undefined,
      totalCompensation,
      records,
    }
  }

  getOrderDetail(orderId: string, userId?: number): {
    order?: Order
    error?: string
  } {
    const order = OrderRepo.getOrderById(orderId)
    if (!order) {
      return { error: '订单不存在' }
    }
    if (userId !== undefined && order.userId !== userId) {
      return { error: '无权访问此订单' }
    }
    return { order }
  }

  getOverdueOrders(today: string = dayjs().format('YYYY-MM-DD')) {
    return OrderRepo.getOverdueOrders(today)
  }
}

export default new OrderService()
