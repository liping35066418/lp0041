import type Database from 'better-sqlite3'
import db from '../lib/db.js'
import EquipmentRepo from './EquipmentRepo.js'
import type {
  InventoryStats,
  InventoryLedger,
  EquipmentSKUWithStatus,
  RentalPeriod,
} from '../types/index.js'
import { OrderStatus, SkuStatus, LedgerType } from '../types/index.js'

const LOW_STOCK_THRESHOLD = 5

const EXCLUDED_STATUSES: OrderStatus[] = [OrderStatus.CANCELLED, OrderStatus.REFUNDED]

interface LedgerRow {
  id: number
  sku_id: number
  type: string
  quantity: number
  before_stock: number
  after_stock: number
  reason: string | null
  operator_id: number | null
  order_id: string | null
  created_at: string
}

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

function mapLedger(row: LedgerRow): InventoryLedger {
  return {
    id: row.id,
    skuId: row.sku_id,
    type: row.type as LedgerType,
    quantity: row.quantity,
    beforeStock: row.before_stock ?? 0,
    afterStock: row.after_stock ?? 0,
    reason: row.reason ?? '',
    operatorId: row.operator_id ?? null,
    orderId: row.order_id ?? null,
    createdAt: row.created_at,
  }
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

function normalizeDate(dateStr: string): string {
  const d = new Date(dateStr)
  return d.toISOString().split('T')[0]
}

class InventoryRepo {
  private db: Database.Database

  constructor() {
    this.db = db
  }

  getStats(): InventoryStats {
    const totalSkusRow = this.db
      .prepare('SELECT COUNT(*) as count FROM equipment_sku')
      .get() as { count: number }

    const valueRow = this.db
      .prepare(
        'SELECT COALESCE(SUM(total_stock * original_price), 0) as value FROM equipment_sku'
      )
      .get() as { value: number }

    const lowStockRow = this.db
      .prepare(
        `SELECT COUNT(*) as count FROM equipment_sku 
         WHERE total_stock <= ? AND (status = 'available' OR status IS NULL)`
      )
      .get(LOW_STOCK_THRESHOLD) as { count: number }

    const damagedRow = this.db
      .prepare(
        `SELECT COUNT(*) as count FROM equipment_sku 
         WHERE status IN ('damaged', 'maintenance')`
      )
      .get() as { count: number }

    const equipCountRow = this.db
      .prepare('SELECT COUNT(*) as count FROM equipment')
      .get() as { count: number }

    return {
      totalSkus: totalSkusRow.count,
      totalStockValue: valueRow.value,
      lowStockAlerts: lowStockRow.count,
      damagedCount: damagedRow.count,
      totalEquipmentCount: equipCountRow.count,
      lastUpdated: new Date().toISOString(),
    }
  }

  getInventoryLedger(skuId: number, limit = 100): InventoryLedger[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM inventory_ledger 
         WHERE sku_id = ? 
         ORDER BY created_at DESC, id DESC 
         LIMIT ?`
      )
      .all(skuId, limit) as LedgerRow[]

    return rows.map(mapLedger)
  }

  adjustStock(
    skuId: number,
    delta: number,
    reason: string,
    ledgerType: LedgerType = LedgerType.ADJUST,
    operatorId?: number | null,
    orderId?: string | null
  ): { success: boolean; sku?: EquipmentSKUWithStatus; ledger?: InventoryLedger } {
    const adjustTx = this.db.transaction(() => {
      const skuRow = this.db
        .prepare('SELECT * FROM equipment_sku WHERE id = ?')
        .get(skuId) as SKURow | undefined

      if (!skuRow) {
        return { success: false }
      }

      const currentStock = skuRow.total_stock ?? 0
      const newStock = currentStock + delta

      if (newStock < 0) {
        return { success: false }
      }

      const updateResult = this.db
        .prepare('UPDATE equipment_sku SET total_stock = ? WHERE id = ?')
        .run(newStock, skuId)

      if (updateResult.changes === 0) {
        return { success: false }
      }

      const ledgerResult = this.db
        .prepare(
          `INSERT INTO inventory_ledger 
           (sku_id, type, quantity, before_stock, after_stock, reason, operator_id, order_id) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          skuId,
          ledgerType,
          delta,
          currentStock,
          newStock,
          reason,
          operatorId ?? null,
          orderId ?? null
        )

      const updatedSkuRow = this.db
        .prepare('SELECT * FROM equipment_sku WHERE id = ?')
        .get(skuId) as SKURow

      const ledgerRow = this.db
        .prepare('SELECT * FROM inventory_ledger WHERE id = ?')
        .get(ledgerResult.lastInsertRowid) as LedgerRow

      return {
        success: true,
        sku: mapSKU(updatedSkuRow),
        ledger: mapLedger(ledgerRow),
      }
    })

    return adjustTx() as {
      success: boolean
      sku?: EquipmentSKUWithStatus
      ledger?: InventoryLedger
    }
  }

  getAvailableStock(
    skuId: number,
    startDate: string,
    endDate: string
  ): {
    totalStock: number
    rentedCount: number
    available: number
    conflictDates: string[]
  } {
    const skuRow = this.db
      .prepare('SELECT * FROM equipment_sku WHERE id = ?')
      .get(skuId) as SKURow | undefined

    if (!skuRow) {
      return { totalStock: 0, rentedCount: 0, available: 0, conflictDates: [] }
    }

    const totalStock = skuRow.total_stock ?? 0

    const statusPlaceholders = EXCLUDED_STATUSES.map(() => '?').join(',')
    const conflictPeriods = this.db
      .prepare(
        `SELECT * FROM rental_period 
         WHERE sku_id = ? 
           AND status NOT IN (${statusPlaceholders})
           AND start_date < ? 
           AND end_date > ?`
      )
      .all(skuId, ...EXCLUDED_STATUSES, endDate, startDate) as RentalPeriodRow[]

    const dateQuantityMap = new Map<string, number>()

    const reqStart = normalizeDate(startDate)
    const reqEnd = normalizeDate(endDate)

    for (const period of conflictPeriods) {
      const rp = mapRentalPeriod(period)
      const rpStart = normalizeDate(rp.startDate)
      const rpEnd = normalizeDate(rp.endDate)

      const overlapStartStr = rpStart > reqStart ? rpStart : reqStart
      const overlapEndStr = rpEnd < reqEnd ? rpEnd : reqEnd

      const overlapStart = new Date(overlapStartStr)
      const overlapEnd = new Date(overlapEndStr)

      const cursor = new Date(overlapStart)
      while (cursor <= overlapEnd) {
        const dateKey = cursor.toISOString().split('T')[0]
        const current = dateQuantityMap.get(dateKey) || 0
        dateQuantityMap.set(dateKey, current + rp.quantity)
        cursor.setDate(cursor.getDate() + 1)
      }
    }

    let maxRentedCount = 0
    const conflictDates: string[] = []

    for (const [date, rented] of dateQuantityMap) {
      if (rented > maxRentedCount) {
        maxRentedCount = rented
      }
      if (rented >= totalStock) {
        conflictDates.push(date)
      }
    }

    const available = Math.max(0, totalStock - maxRentedCount)

    return {
      totalStock,
      rentedCount: maxRentedCount,
      available,
      conflictDates,
    }
  }

  updateSkuStatus(skuId: number, status: SkuStatus): EquipmentSKUWithStatus | null {
    return EquipmentRepo.updateSkuStatus(skuId, status)
  }

  getRentalPeriods(
    skuId: number,
    startDate: string,
    endDate: string,
    excludeStatuses: OrderStatus[] = EXCLUDED_STATUSES
  ): RentalPeriod[] {
    const placeholders = excludeStatuses.map(() => '?').join(',')
    const rows = this.db
      .prepare(
        `SELECT * FROM rental_period 
         WHERE sku_id = ? 
           AND status NOT IN (${placeholders})
           AND start_date < ? 
           AND end_date > ?
         ORDER BY start_date ASC`
      )
      .all(skuId, ...excludeStatuses, endDate, startDate) as RentalPeriodRow[]

    return rows.map(mapRentalPeriod)
  }

  transaction<T>(fn: (tx: Database.Database) => T): T {
    const transaction = this.db.transaction(fn)
    return transaction(this.db) as T
  }
}

export default new InventoryRepo()
