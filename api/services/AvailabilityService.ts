import type Database from 'better-sqlite3'
import db from '../lib/db.js'
import type {
  AvailabilityRequest,
  AvailabilityResult,
  RentalPeriod,
  EquipmentSKUWithStatus,
} from '../types/index.js'
import { OrderStatus, SkuStatus } from '../types/index.js'

const EXCLUDED_STATUSES: OrderStatus[] = [OrderStatus.CANCELLED, OrderStatus.REFUNDED]

interface SKURow {
  id: number
  equipment_id: number
  spec_name: string
  total_stock: number
  daily_price: number
  deposit: number
  original_price: number
  status: string
}

interface RentalPeriodRow {
  id: number
  order_id: string
  sku_id: number
  start_date: string
  end_date: string
  quantity: number
  status: string
}

function normalizeDate(dateStr: string): string {
  const d = new Date(dateStr)
  return d.toISOString().split('T')[0]
}

function isOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  return aStart < bEnd && aEnd > bStart
}

function mapSKU(row: SKURow): EquipmentSKUWithStatus {
  return {
    id: row.id,
    equipmentId: row.equipment_id,
    specName: row.spec_name,
    totalStock: row.total_stock ?? 0,
    availableStock: row.total_stock ?? 0,
    dailyPrice: row.daily_price ?? 0,
    deposit: row.deposit ?? 0,
    originalPrice: row.original_price ?? 0,
    status: ((row.status as SkuStatus) || SkuStatus.AVAILABLE),
  }
}

function mapRentalPeriod(row: RentalPeriodRow): RentalPeriod {
  return {
    id: row.id,
    orderId: row.order_id,
    skuId: row.sku_id,
    startDate: row.start_date,
    endDate: row.end_date,
    quantity: row.quantity,
    status: row.status,
  }
}

class AvailabilityService {
  private db: Database.Database

  constructor() {
    this.db = db
  }

  checkBatchAvailability(
    requests: AvailabilityRequest[]
  ): Map<number, AvailabilityResult> & { allAvailable: boolean } {
    const results = new Map<number, AvailabilityResult>() as Map<number, AvailabilityResult> & { allAvailable: boolean }
    ;(results as any).allAvailable = true
    let allFlag = true

    if (requests.length === 0) {
      return results
    }

    const skuIds = [...new Set(requests.map((r) => r.skuId))]

    const skuPlaceholders = skuIds.map(() => '?').join(',')
    const skuRows = this.db
      .prepare(
        `SELECT * FROM equipment_sku WHERE id IN (${skuPlaceholders})`
      )
      .all(...skuIds) as SKURow[]

    const skuMap = new Map<number, EquipmentSKUWithStatus>()
    for (const row of skuRows) {
      skuMap.set(row.id, mapSKU(row))
    }

    const minStart = requests.reduce((min, r) => {
      const s = normalizeDate(r.startDate)
      return s < min ? s : min
    }, normalizeDate(requests[0].startDate))

    const maxEnd = requests.reduce((max, r) => {
      const e = normalizeDate(r.endDate)
      return e > max ? e : max
    }, normalizeDate(requests[0].endDate))

    const statusPlaceholders = EXCLUDED_STATUSES.map(() => '?').join(',')
    const existingPeriodsRows = this.db
      .prepare(
        `SELECT * FROM rental_period 
         WHERE sku_id IN (${skuPlaceholders})
           AND status NOT IN (${statusPlaceholders})
           AND start_date < ? 
           AND end_date > ?`
      )
      .all(...skuIds, ...EXCLUDED_STATUSES, maxEnd, minStart) as RentalPeriodRow[]

    const existingPeriodsBySku = new Map<number, RentalPeriod[]>()
    for (const row of existingPeriodsRows) {
      const period = mapRentalPeriod(row)
      if (!existingPeriodsBySku.has(period.skuId)) {
        existingPeriodsBySku.set(period.skuId, [])
      }
      existingPeriodsBySku.get(period.skuId)!.push(period)
    }

    for (const req of requests) {
      const sku = skuMap.get(req.skuId)
      if (!sku) {
        allFlag = false
        results.set(req.skuId, {
          skuId: req.skuId,
          available: false,
          conflictDates: [],
          maxAvailable: 0,
          totalStock: 0,
          rentedCount: 0,
        })
        continue
      }

      const reqStart = normalizeDate(req.startDate)
      const reqEnd = normalizeDate(req.endDate)

      const existing = existingPeriodsBySku.get(req.skuId) || []

      const dateRentedQty = new Map<string, number>()

      const startCursor = new Date(reqStart)
      const endCursor = new Date(reqEnd)
      const dateCursor = new Date(startCursor)
      while (dateCursor <= endCursor) {
        const key = dateCursor.toISOString().split('T')[0]
        dateRentedQty.set(key, 0)
        dateCursor.setDate(dateCursor.getDate() + 1)
      }

      for (const period of existing) {
        const pStart = normalizeDate(period.startDate)
        const pEnd = normalizeDate(period.endDate)

        if (!isOverlap(reqStart, reqEnd, pStart, pEnd)) {
          continue
        }

        const overlapStart = pStart > reqStart ? pStart : reqStart
        const overlapEnd = pEnd < reqEnd ? pEnd : reqEnd

        const overlapCursor = new Date(overlapStart)
        const overlapEndDate = new Date(overlapEnd)
        while (overlapCursor <= overlapEndDate) {
          const key = overlapCursor.toISOString().split('T')[0]
          const current = dateRentedQty.get(key) || 0
          dateRentedQty.set(key, current + period.quantity)
          overlapCursor.setDate(overlapCursor.getDate() + 1)
        }
      }

      let maxRentedCount = 0
      const conflictDates: string[] = []

      for (const [date, rented] of dateRentedQty) {
        if (rented > maxRentedCount) {
          maxRentedCount = rented
        }
        if (rented + req.quantity > sku.totalStock) {
          conflictDates.push(date)
        }
      }

      const maxAvailable = Math.max(0, sku.totalStock - maxRentedCount)
      const available = req.quantity <= maxAvailable && conflictDates.length === 0
      if (!available) allFlag = false

      results.set(req.skuId, {
        skuId: req.skuId,
        available,
        conflictDates,
        maxAvailable,
        totalStock: sku.totalStock,
        rentedCount: maxRentedCount,
      })
    }

    ;(results as any).allAvailable = allFlag
    return results
  }

  checkAvailability(request: AvailabilityRequest): AvailabilityResult {
    return this.checkSingleAvailability(
      request.skuId,
      request.startDate,
      request.endDate,
      request.quantity
    )
  }

  batchLockKeys(requests: AvailabilityRequest[]): Array<{ key: string }> {
    const result: Array<{ key: string }> = []
    for (const req of requests) {
      result.push({ key: `sku:${req.skuId}:${req.startDate}:${req.endDate}` })
    }
    return result
  }

  checkSingleAvailability(
    skuId: number,
    startDate: string,
    endDate: string,
    quantity: number = 1
  ): AvailabilityResult {
    const results = this.checkBatchAvailability([
      { skuId, startDate, endDate, quantity },
    ])
    const result = results.get(skuId)
    if (!result) {
      return {
        skuId,
        available: false,
        conflictDates: [],
        maxAvailable: 0,
        totalStock: 0,
        rentedCount: 0,
      }
    }
    return result
  }

  validateAndReport(
    requests: AvailabilityRequest[]
  ): {
    allAvailable: boolean
    results: AvailabilityResult[]
    summary: { total: number; available: number; conflict: number }
  } {
    const resultMap = this.checkBatchAvailability(requests)
    const results: AvailabilityResult[] = []

    let availableCount = 0
    let conflictCount = 0

    for (const req of requests) {
      const r = resultMap.get(req.skuId)
      if (r) {
        results.push(r)
        if (r.available) {
          availableCount++
        } else {
          conflictCount++
        }
      } else {
        conflictCount++
        results.push({
          skuId: req.skuId,
          available: false,
          conflictDates: [],
          maxAvailable: 0,
          totalStock: 0,
          rentedCount: 0,
        })
      }
    }

    return {
      allAvailable: conflictCount === 0,
      results,
      summary: {
        total: requests.length,
        available: availableCount,
        conflict: conflictCount,
      },
    }
  }
}

export default new AvailabilityService()
