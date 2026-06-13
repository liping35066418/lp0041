import dayjs from 'dayjs'
import type {
  PricingRequest,
  PricingResult,
  PricingBreakdown,
  OrderItem,
  EquipmentSKU,
  TeamRoute,
  TeamActivity,
  Coupon,
  Package,
  DiscountApplied,
} from '../types/index.js'
import { CouponType, PackageType } from '../types/index.js'
import TeamRepo from '../repositories/TeamRepo.js'
import db from '../lib/db.js'

function getSkuById(skuId: number): (EquipmentSKU & { equipmentName?: string }) | null {
  const row = db
    .prepare(
      `SELECT s.*, e.name as equipment_name 
       FROM equipment_sku s 
       LEFT JOIN equipment e ON s.equipment_id = e.id 
       WHERE s.id = ?`,
    )
    .get(skuId) as
    | {
        id: number
        equipment_id: number
        spec_name: string
        total_stock: number
        daily_price: number
        deposit: number
        original_price: number
        equipment_name: string
      }
    | undefined
  if (!row) return null
  return {
    id: row.id,
    equipmentId: row.equipment_id,
    specName: row.spec_name,
    totalStock: row.total_stock,
    dailyPrice: row.daily_price,
    deposit: row.deposit,
    originalPrice: row.original_price,
    equipmentName: row.equipment_name,
  }
}

function getRouteByActivityId(activityId: number): TeamRoute | null {
  const activity = db
    .prepare('SELECT route_id FROM team_activity WHERE id = ?')
    .get(activityId) as { route_id: number } | undefined
  if (!activity) return null
  return TeamRepo.getRouteDetail(activity.route_id)
}

function isCouponValid(coupon: Coupon, now: Date): boolean {
  if (coupon.usedCount >= coupon.maxCount) return false
  if (coupon.validFrom) {
    const validFrom = new Date(coupon.validFrom.replace(' ', 'T'))
    if (now < validFrom) return false
  }
  if (coupon.validTo) {
    const validTo = new Date(coupon.validTo.replace(' ', 'T'))
    if (now > validTo) return false
  }
  return true
}

function isPackageValid(pkg: Package, now: Date): boolean {
  if (pkg.validFrom) {
    const validFrom = new Date(pkg.validFrom.replace(' ', 'T'))
    if (now < validFrom) return false
  }
  if (pkg.validTo) {
    const validTo = new Date(pkg.validTo.replace(' ', 'T'))
    if (now > validTo) return false
  }
  return true
}

function calculateDays(start: string, end: string): number {
  const s = dayjs(start)
  const e = dayjs(end)
  return Math.max(1, e.diff(s, 'day') + 1)
}

class PricingService {
  calculatePricing(req: PricingRequest): PricingResult & {
    discounts: DiscountApplied[]
  } {
    const { items, couponCode, depositRatio = 0.3 } = req
    const now = new Date()

    const breakdown: PricingBreakdown[] = []
    let originalTotal = 0
    let depositTotal = 0
    const teamPeopleCount: Map<number, number> = new Map()
    let totalTeamPeople = 0

    for (const item of items) {
      if (item.type === 'rental' || item.type === 'individual_rental') {
        const sku = item.skuId !== undefined ? getSkuById(item.skuId) : null
        const itemName = sku
          ? `${sku.equipmentName || ''} ${sku.specName}`.trim()
          : `SKU#${item.skuId}`
        const unitPrice = sku?.dailyPrice ?? item.unitPrice ?? 0
        const days = calculateDays(item.startDate, item.endDate)
        const subtotal = unitPrice * days * item.quantity

        breakdown.push({
          item: itemName,
          days,
          unitPrice,
          quantity: item.quantity,
          subtotal,
        })

        originalTotal += subtotal
        if (sku) {
          depositTotal += sku.deposit * item.quantity
        }
      } else if (item.type === 'team_package' && item.activityId !== undefined) {
        const route = getRouteByActivityId(item.activityId)
        const activity = db
          .prepare('SELECT * FROM team_activity WHERE id = ?')
          .get(item.activityId) as TeamActivity | undefined
        const basePrice = route?.basePrice ?? item.unitPrice ?? 0
        const days = route?.days ?? calculateDays(item.startDate, item.endDate)
        const people = item.quantity
        const subtotal = basePrice * people * days

        breakdown.push({
          item: route?.name ?? `团建活动#${item.activityId}`,
          days,
          unitPrice: basePrice,
          quantity: people,
          subtotal,
        })

        originalTotal += subtotal
        teamPeopleCount.set(item.activityId, people)
        totalTeamPeople += people
        void activity
      }
    }

    const discounts: DiscountApplied[] = []
    let packageDiscount = 0
    let appliedPackageId: number | undefined

    if (totalTeamPeople > 0) {
      const packages = TeamRepo.listPackages(true)
      const validPackages = packages.filter(
        (p) => p.type === PackageType.TEAM_PACKAGE && isPackageValid(p, now),
      )
      for (const pkg of validPackages) {
        if (totalTeamPeople >= pkg.minPeople) {
          let teamSubtotal = 0
          for (const item of items) {
            if (item.type === 'team_package') {
              const route =
                item.activityId !== undefined ? getRouteByActivityId(item.activityId) : null
              const basePrice = route?.basePrice ?? item.unitPrice ?? 0
              const days = route?.days ?? calculateDays(item.startDate, item.endDate)
              teamSubtotal += basePrice * item.quantity * days
            }
          }
          packageDiscount = teamSubtotal * (1 - pkg.discountRate)
          appliedPackageId = pkg.id
          discounts.push({
            packageId: pkg.id,
            description: `${pkg.name} 满${pkg.minPeople}人${(1 - pkg.discountRate) * 10}折`,
            amount: Math.round(packageDiscount * 100) / 100,
          })
          break
        }
      }
    }

    let couponDiscount = 0
    let appliedCouponId: number | undefined
    const appliedPkg = appliedPackageId !== undefined
      ? TeamRepo.listPackages().find((p) => p.id === appliedPackageId)
      : undefined

    if (couponCode) {
      const coupon = TeamRepo.getCouponByCode(couponCode)
      if (coupon && isCouponValid(coupon, now)) {
        const canStackWithPackage = !appliedPkg || coupon.stackable
        if (canStackWithPackage) {
          const amountAfterPackage = originalTotal - packageDiscount
          if (amountAfterPackage >= coupon.minAmount) {
            if (coupon.type === CouponType.FIXED) {
              couponDiscount = coupon.value
            } else if (coupon.type === CouponType.PERCENT) {
              couponDiscount = amountAfterPackage * coupon.value
            }
            couponDiscount = Math.min(couponDiscount, amountAfterPackage)
            appliedCouponId = coupon.id
            discounts.push({
              couponId: coupon.id,
              description: `${coupon.name || '优惠券'} ${
                coupon.type === CouponType.FIXED ? `-¥${coupon.value}` : `-${(coupon.value * 100).toFixed(0)}%`
              }`,
              amount: Math.round(couponDiscount * 100) / 100,
            })
          }
        }
      }
    }

    const discountAmount = packageDiscount + couponDiscount
    const finalTotal = Math.max(0, Math.round((originalTotal - discountAmount) * 100) / 100)
    const depositAmount = Math.round(finalTotal * depositRatio * 100) / 100
    const finalAmount = Math.round((finalTotal - depositAmount) * 100) / 100

    return {
      originalTotal: Math.round(originalTotal * 100) / 100,
      packageDiscount: Math.round(packageDiscount * 100) / 100,
      couponDiscount: Math.round(couponDiscount * 100) / 100,
      finalTotal,
      depositAmount,
      finalAmount,
      depositTotal: Math.round(depositTotal * 100) / 100,
      breakdown,
      discounts,
      couponId: appliedCouponId,
      packageId: appliedPackageId,
    }
  }

  getDepositRatio(): number {
    return 0.3
  }
}

export default new PricingService()
