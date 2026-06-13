interface LockEntry {
  holder: string
  acquiredAt: number
  ttl: number
}

const locks = new Map<string, LockEntry>()

const DEFAULT_TTL = 30000
const RETRY_COUNT = 3
const RETRY_INTERVAL = 100

function generateHolderId(): string {
  return `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function isLockExpired(entry: LockEntry): boolean {
  return Date.now() - entry.acquiredAt > entry.ttl
}

function cleanupExpired(): void {
  for (const [key, entry] of locks.entries()) {
    if (isLockExpired(entry)) {
      locks.delete(key)
    }
  }
}

export function acquireLock(key: string, ttl: number = DEFAULT_TTL): string | null {
  cleanupExpired()

  if (locks.has(key) && !isLockExpired(locks.get(key)!)) {
    return null
  }

  const holder = generateHolderId()
  locks.set(key, {
    holder,
    acquiredAt: Date.now(),
    ttl,
  })

  return holder
}

export function acquireLockWithRetry(
  key: string,
  ttl: number = DEFAULT_TTL,
  retries: number = RETRY_COUNT,
): Promise<string | null> {
  return new Promise((resolve) => {
    let attempts = 0
    const tryAcquire = (): void => {
      const holder = acquireLock(key, ttl)
      if (holder) {
        resolve(holder)
        return
      }
      attempts++
      if (attempts >= retries) {
        resolve(null)
        return
      }
      setTimeout(tryAcquire, RETRY_INTERVAL)
    }
    tryAcquire()
  })
}

export function releaseLock(key: string, holder: string): boolean {
  const entry = locks.get(key)
  if (!entry) return true
  if (entry.holder !== holder) return false
  locks.delete(key)
  return true
}

export function releaseLocks(keys: Array<{ key: string; holder: string }>): void {
  for (const { key, holder } of keys) {
    releaseLock(key, holder)
  }
}

export function generateSkuLockKey(skuId: number, date: string): string {
  return `sku:${skuId}:${date}`
}

export function generateOrderLockKey(orderId: string): string {
  return `order:${orderId}`
}

export function generateActivityLockKey(activityId: number): string {
  return `activity:${activityId}`
}
