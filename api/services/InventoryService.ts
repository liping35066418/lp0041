import InventoryRepo from '../repositories/InventoryRepo.js'
import EquipmentRepo from '../repositories/EquipmentRepo.js'
import type {
  InventoryStats,
  DamageLevel,
  DamageRecord,
  InspectionRecord,
  EquipmentSKUWithStatus,
} from '../types/index.js'
import { DamageLevel as DamageLevelEnum, SkuStatus, LedgerType } from '../types/index.js'

const CACHE_TTL_MS = 10 * 1000

interface CacheEntry<T> {
  value: T
  timestamp: number
}

class TTLCache<K, V> {
  private cache = new Map<K, CacheEntry<V>>()
  private ttl: number

  constructor(ttl: number) {
    this.ttl = ttl
  }

  get(key: K): V | undefined {
    const entry = this.cache.get(key)
    if (!entry) return undefined

    const now = Date.now()
    if (now - entry.timestamp > this.ttl) {
      this.cache.delete(key)
      return undefined
    }
    return entry.value
  }

  set(key: K, value: V): void {
    this.cache.set(key, {
      value,
      timestamp: Date.now(),
    })
  }

  invalidate(key: K): void {
    this.cache.delete(key)
  }

  clear(): void {
    this.cache.clear()
  }
}

const statsCache = new TTLCache<string, InventoryStats>(CACHE_TTL_MS)
const STATS_CACHE_KEY = 'inventory:stats'

class InventoryService {
  getRealtimeStats(forceRefresh = false): InventoryStats {
    if (!forceRefresh) {
      const cached = statsCache.get(STATS_CACHE_KEY)
      if (cached) {
        return cached
      }
    }

    const stats = InventoryRepo.getStats()
    statsCache.set(STATS_CACHE_KEY, stats)
    return stats
  }

  registerDamage(
    skuId: number,
    level: DamageLevel,
    description: string,
    images: string[],
    operatorId: number,
    orderId?: number | string | null
  ): {
    success: boolean
    damage?: DamageRecord
    sku?: EquipmentSKUWithStatus
    error?: string
  } {
    const sku = EquipmentRepo.getSKUById(skuId)
    if (!sku) {
      return { success: false, error: 'SKU不存在' }
    }

    const damage = EquipmentRepo.createDamage({
      skuId,
      orderId: orderId ?? null,
      level,
      description,
      images,
      reportedBy: operatorId,
    })

    let updatedSku: EquipmentSKUWithStatus | null = null
    if (level === DamageLevelEnum.NONE) {
      updatedSku = EquipmentRepo.updateSkuStatus(skuId, SkuStatus.AVAILABLE)
    } else if (
      level === DamageLevelEnum.MINOR ||
      level === DamageLevelEnum.MODERATE
    ) {
      updatedSku = EquipmentRepo.updateSkuStatus(skuId, SkuStatus.DAMAGED)
    } else {
      updatedSku = EquipmentRepo.updateSkuStatus(skuId, SkuStatus.MAINTENANCE)
    }

    this.invalidateStatsCache()

    return {
      success: true,
      damage,
      sku: updatedSku || undefined,
    }
  }

  doInspection(
    skuId: number,
    orderId: number | string | null,
    statusResult: string,
    notes: string,
    inspectorId: number,
    images: string[] = []
  ): {
    success: boolean
    inspection?: InspectionRecord
    sku?: EquipmentSKUWithStatus
    error?: string
  } {
    const sku = EquipmentRepo.getSKUById(skuId)
    if (!sku) {
      return { success: false, error: 'SKU不存在' }
    }

    const inspection = EquipmentRepo.createInspection({
      skuId,
      orderId: orderId ?? null,
      statusResult,
      notes,
      images,
      inspectorId,
    })

    let updatedSku: EquipmentSKUWithStatus | null = null
    if (statusResult === 'normal' || statusResult === 'ok' || statusResult === 'pass') {
      updatedSku = EquipmentRepo.updateSkuStatus(skuId, SkuStatus.AVAILABLE)
    } else if (
      statusResult === 'damaged' ||
      statusResult === 'minor_damage' ||
      statusResult === 'moderate_damage'
    ) {
      updatedSku = EquipmentRepo.updateSkuStatus(skuId, SkuStatus.DAMAGED)
    } else if (
      statusResult === 'severe_damage' ||
      statusResult === 'total_loss' ||
      statusResult === 'needs_repair'
    ) {
      updatedSku = EquipmentRepo.updateSkuStatus(skuId, SkuStatus.MAINTENANCE)
    }

    this.invalidateStatsCache()

    return {
      success: true,
      inspection,
      sku: updatedSku || undefined,
    }
  }

  getSKUAvailableStock(
    skuId: number,
    startDate: string,
    endDate: string
  ): ReturnType<typeof InventoryRepo.getAvailableStock> {
    return InventoryRepo.getAvailableStock(skuId, startDate, endDate)
  }

  adjustStockWithReason(
    skuId: number,
    delta: number,
    reason: string,
    operatorId?: number | null,
    orderId?: string | null
  ): ReturnType<typeof InventoryRepo.adjustStock> {
    const ledgerType: LedgerType =
      delta > 0 ? LedgerType.INBOUND : delta < 0 ? LedgerType.OUTBOUND : LedgerType.ADJUST
    const result = InventoryRepo.adjustStock(
      skuId,
      delta,
      reason,
      ledgerType,
      operatorId,
      orderId
    )
    if (result.success) {
      this.invalidateStatsCache()
    }
    return result
  }

  calculateDamageCompensation(
    originalPrice: number,
    level: DamageLevel
  ): number {
    const rates: Record<DamageLevel, number> = {
      [DamageLevelEnum.NONE]: 0,
      [DamageLevelEnum.MINOR]: 0.1,
      [DamageLevelEnum.MODERATE]: 0.4,
      [DamageLevelEnum.SEVERE]: 0.8,
      [DamageLevelEnum.TOTAL]: 1.0,
    }
    const rate = rates[level] ?? 0
    return Math.round(originalPrice * rate * 100) / 100
  }

  private invalidateStatsCache(): void {
    statsCache.invalidate(STATS_CACHE_KEY)
  }
}

export default new InventoryService()
