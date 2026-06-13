import { logger } from './logger.js'

interface CacheEntry<T> {
  value: T
  expiresAt: number
}

class TTLCache {
  private cache: Map<string, CacheEntry<unknown>> = new Map()
  private cleanupTimer: NodeJS.Timeout | null = null

  constructor(cleanupIntervalMs: number = 60 * 1000) {
    this.startCleanup(cleanupIntervalMs)
  }

  private startCleanup(intervalMs: number): void {
    this.cleanupTimer = setInterval(() => {
      const now = Date.now()
      let cleaned = 0
      for (const [key, entry] of this.cache.entries()) {
        if (entry.expiresAt < now) {
          this.cache.delete(key)
          cleaned++
        }
      }
      if (cleaned > 0) {
        logger.debug(`[Cache] Cleaned up ${cleaned} expired entries`)
      }
    }, intervalMs)
    this.cleanupTimer.unref()
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    const entry: CacheEntry<T> = {
      value,
      expiresAt: Date.now() + ttlMs,
    }
    this.cache.set(key, entry as CacheEntry<unknown>)
  }

  get<T>(key: string): T | null {
    const entry = this.cache.get(key) as CacheEntry<T> | undefined
    if (!entry) return null

    if (entry.expiresAt < Date.now()) {
      this.cache.delete(key)
      return null
    }

    return entry.value
  }

  getOrSet<T>(key: string, ttlMs: number, factory: () => T): T {
    const existing = this.get<T>(key)
    if (existing !== null) return existing

    const value = factory()
    this.set(key, value, ttlMs)
    return value
  }

  async getOrSetAsync<T>(key: string, ttlMs: number, factory: () => Promise<T>): Promise<T> {
    const existing = this.get<T>(key)
    if (existing !== null) return existing

    const value = await factory()
    this.set(key, value, ttlMs)
    return value
  }

  del(key: string): boolean {
    return this.cache.delete(key)
  }

  deletePattern(pattern: RegExp): number {
    let deleted = 0
    for (const key of this.cache.keys()) {
      if (pattern.test(key)) {
        this.cache.delete(key)
        deleted++
      }
    }
    return deleted
  }

  expire(key: string, ttlMs: number): boolean {
    const entry = this.cache.get(key)
    if (!entry) return false
    entry.expiresAt = Date.now() + ttlMs
    return true
  }

  ttl(key: string): number {
    const entry = this.cache.get(key)
    if (!entry) return -2

    const remaining = entry.expiresAt - Date.now()
    if (remaining <= 0) {
      this.cache.delete(key)
      return -1
    }
    return remaining
  }

  has(key: string): boolean {
    const entry = this.cache.get(key)
    if (!entry) return false
    if (entry.expiresAt < Date.now()) {
      this.cache.delete(key)
      return false
    }
    return true
  }

  clear(): void {
    this.cache.clear()
  }

  size(): number {
    const now = Date.now()
    let count = 0
    for (const entry of this.cache.values()) {
      if (entry.expiresAt >= now) count++
    }
    return count
  }

  keys(): string[] {
    const now = Date.now()
    const result: string[] = []
    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiresAt >= now) {
        result.push(key)
      }
    }
    return result
  }

  shutdown(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer)
      this.cleanupTimer = null
    }
    this.cache.clear()
  }
}

export const cache = new TTLCache()
