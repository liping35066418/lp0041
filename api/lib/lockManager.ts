import { logger } from './logger.js'

const LOCK_TTL_MS = 30 * 1000
const SPIN_RETRIES = 3
const SPIN_INTERVAL_MS = 100

interface LockEntry {
  key: string
  owner: string
  acquiredAt: number
  expiresAt: number
}

class LockManager {
  private locks: Map<string, LockEntry> = new Map()
  private cleanupTimer: NodeJS.Timeout | null = null

  constructor() {
    this.startCleanup()
  }

  private startCleanup(): void {
    this.cleanupTimer = setInterval(() => {
      const now = Date.now()
      let expired = 0
      for (const [key, entry] of this.locks.entries()) {
        if (entry.expiresAt < now) {
          this.locks.delete(key)
          expired++
        }
      }
      if (expired > 0) {
        logger.warn(`[LockManager] Cleaned up ${expired} expired locks`)
      }
    }, 5000)
    this.cleanupTimer.unref()
  }

  private buildKey(skuId: number | string, date: string): string {
    return `sku:${skuId}:date:${date}`
  }

  private generateOwner(): string {
    return `lock_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
  }

  private tryAcquireInternal(key: string, ttlMs: number = LOCK_TTL_MS): string | null {
    const now = Date.now()
    const existing = this.locks.get(key)

    if (existing && existing.expiresAt > now) {
      return null
    }

    const owner = this.generateOwner()
    const entry: LockEntry = {
      key,
      owner,
      acquiredAt: now,
      expiresAt: now + ttlMs,
    }
    this.locks.set(key, entry)
    return owner
  }

  async acquireLock(
    skuId: number | string,
    date: string,
    options: { retries?: number; intervalMs?: number; ttlMs?: number } = {},
  ): Promise<string | null> {
    const key = this.buildKey(skuId, date)
    const {
      retries = SPIN_RETRIES,
      intervalMs = SPIN_INTERVAL_MS,
      ttlMs = LOCK_TTL_MS,
    } = options

    for (let attempt = 0; attempt <= retries; attempt++) {
      const owner = this.tryAcquireInternal(key, ttlMs)
      if (owner) {
        logger.debug(`[LockManager] Acquired lock ${key} on attempt ${attempt + 1}`)
        return owner
      }

      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, intervalMs))
      }
    }

    logger.warn(`[LockManager] Failed to acquire lock ${key} after ${retries + 1} attempts`)
    return null
  }

  async acquireLocks(
    items: Array<{ skuId: number | string; date: string }>,
    options: { retries?: number; intervalMs?: number; ttlMs?: number } = {},
  ): Promise<Map<string, string> | null> {
    const sortedItems = [...items].sort((a, b) => {
      const ka = this.buildKey(a.skuId, a.date)
      const kb = this.buildKey(b.skuId, b.date)
      return ka.localeCompare(kb)
    })

    const acquired = new Map<string, string>()

    for (const item of sortedItems) {
      const owner = await this.acquireLock(item.skuId, item.date, options)
      if (!owner) {
        this.releaseLocks(acquired)
        return null
      }
      const key = this.buildKey(item.skuId, item.date)
      acquired.set(key, owner)
    }

    return acquired
  }

  releaseLock(skuId: number | string, date: string, owner: string): boolean {
    const key = this.buildKey(skuId, date)
    const entry = this.locks.get(key)

    if (!entry) {
      logger.warn(`[LockManager] Release called on non-existent lock ${key}`)
      return false
    }

    if (entry.owner !== owner) {
      logger.error(`[LockManager] Release denied for lock ${key}: owner mismatch`)
      return false
    }

    this.locks.delete(key)
    logger.debug(`[LockManager] Released lock ${key}`)
    return true
  }

  releaseLocks(locks: Map<string, string>): void {
    for (const [key, owner] of locks.entries()) {
      const match = key.match(/^sku:([^:]+):date:(.+)$/)
      if (match) {
        const [, skuId, date] = match
        this.releaseLock(skuId, date, owner)
      }
    }
  }

  isLocked(skuId: number | string, date: string): boolean {
    const key = this.buildKey(skuId, date)
    const entry = this.locks.get(key)
    if (!entry) return false
    return entry.expiresAt > Date.now()
  }

  getStats(): { total: number; active: number } {
    const now = Date.now()
    let active = 0
    for (const entry of this.locks.values()) {
      if (entry.expiresAt > now) active++
    }
    return {
      total: this.locks.size,
      active,
    }
  }

  shutdown(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer)
      this.cleanupTimer = null
    }
    this.locks.clear()
  }
}

export const lockManager = new LockManager()
