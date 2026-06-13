import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { authMiddleware, adminMiddleware } from '../middleware/auth.js'
import { inventoryQueryLimiter } from '../middleware/rateLimit.js'
import { success, fail, error, notFound } from '../lib/response.js'
import InventoryService from '../services/InventoryService.js'
import InventoryRepo from '../repositories/InventoryRepo.js'
import EquipmentRepo from '../repositories/EquipmentRepo.js'

const router = Router()

const statsQuerySchema = z.object({
  forceRefresh: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
})

const createInspectionSchema = z.object({
  orderId: z.union([z.number().int().positive(), z.string().min(1), z.null()]).optional(),
  statusResult: z.string().min(1, '缺少巡检结果').max(50),
  notes: z.string().max(2000).default(''),
  images: z.array(z.string()).default([]),
  inspectorId: z.number().int().positive().optional(),
})

const ledgerQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(500).optional(),
})

const adjustStockSchema = z.object({
  delta: z.number().int('调整数量必须是整数'),
  reason: z.string().min(1, '缺少调整原因').max(500),
  operatorId: z.number().int().positive().optional(),
  orderId: z.string().optional(),
})

const availableStockQuerySchema = z.object({
  start: z.string().min(1, '缺少开始日期'),
  end: z.string().min(1, '缺少结束日期'),
})

router.get('/stats', async (req: Request, res: Response) => {
  try {
    const parsed = statsQuerySchema.safeParse(req.query)
    const forceRefresh = parsed.success ? parsed.data.forceRefresh : false

    const stats = InventoryService.getRealtimeStats(forceRefresh)
    success(res, stats)
  } catch (err) {
    error(res, err)
  }
})

router.get('/sku/:skuId', async (req: Request, res: Response) => {
  try {
    const skuId = parseInt(req.params.skuId, 10)
    if (isNaN(skuId) || skuId <= 0) {
      fail(res, '无效的SKU ID')
      return
    }

    const sku = EquipmentRepo.getSKUById(skuId)
    if (!sku) {
      notFound(res, 'SKU规格')
      return
    }

    success(res, sku)
  } catch (err) {
    error(res, err)
  }
})

router.get(
  '/sku/:skuId/ledger',
  authMiddleware(true),
  adminMiddleware,
  async (req: Request, res: Response) => {
    try {
      const skuId = parseInt(req.params.skuId, 10)
      if (isNaN(skuId) || skuId <= 0) {
        fail(res, '无效的SKU ID')
        return
      }

      const parsed = ledgerQuerySchema.safeParse(req.query)
      const limit = parsed.success && parsed.data.limit ? parsed.data.limit : 100

      const ledger = InventoryRepo.getInventoryLedger(skuId, limit)

      success(res, {
        skuId,
        list: ledger,
        total: ledger.length,
      })
    } catch (err) {
      error(res, err)
    }
  }
)

router.get(
  '/sku/:skuId/available',
  inventoryQueryLimiter,
  async (req: Request, res: Response) => {
    try {
      const skuId = parseInt(req.params.skuId, 10)
      if (isNaN(skuId) || skuId <= 0) {
        fail(res, '无效的SKU ID')
        return
      }

      const parsed = availableStockQuerySchema.safeParse(req.query)
      if (!parsed.success) {
        fail(res, `参数错误: ${parsed.error.errors[0].message}`)
        return
      }

      const { start, end } = parsed.data
      const availability = InventoryRepo.getAvailableStock(skuId, start, end)

      success(res, {
        skuId,
        startDate: start,
        endDate: end,
        ...availability,
      })
    } catch (err) {
      error(res, err)
    }
  }
)

router.post(
  '/sku/:skuId/adjust',
  authMiddleware(true),
  adminMiddleware,
  async (req: Request, res: Response) => {
    try {
      const skuId = parseInt(req.params.skuId, 10)
      if (isNaN(skuId) || skuId <= 0) {
        fail(res, '无效的SKU ID')
        return
      }

      const parsed = adjustStockSchema.safeParse(req.body)
      if (!parsed.success) {
        const firstError = parsed.error.errors[0]
        const path = firstError.path.join('.') || 'body'
        fail(res, `参数错误 [${path}]: ${firstError.message}`)
        return
      }

      const { delta, reason, operatorId, orderId } = parsed.data
      const opId = operatorId ?? (req as Request & { user?: { id?: number } }).user?.id ?? undefined

      const result = InventoryService.adjustStockWithReason(
        skuId,
        delta,
        reason,
        opId ?? null,
        orderId ?? null
      )

      if (!result.success) {
        fail(
          res,
          delta < 0 ? '库存不足或SKU不存在' : 'SKU不存在，调整失败',
          400
        )
        return
      }

      success(res, {
        sku: result.sku,
        ledger: result.ledger,
      })
    } catch (err) {
      error(res, err)
    }
  }
)

router.post(
  '/:skuId/inspection',
  authMiddleware(true),
  adminMiddleware,
  async (req: Request, res: Response) => {
    try {
      const skuId = parseInt(req.params.skuId, 10)
      if (isNaN(skuId) || skuId <= 0) {
        fail(res, '无效的SKU ID')
        return
      }

      const parsed = createInspectionSchema.safeParse(req.body)
      if (!parsed.success) {
        const firstError = parsed.error.errors[0]
        const path = firstError.path.join('.') || 'body'
        fail(res, `参数错误 [${path}]: ${firstError.message}`)
        return
      }

      const { orderId, statusResult, notes, images, inspectorId } = parsed.data
      const inspId = inspectorId ?? (req as Request & { user?: { id?: number } }).user?.id ?? 1

      const result = InventoryService.doInspection(
        skuId,
        orderId ?? null,
        statusResult,
        notes,
        inspId,
        images
      )

      if (!result.success) {
        if (result.error?.includes('不存在')) {
          notFound(res, 'SKU规格')
        } else {
          fail(res, result.error || '巡检登记失败')
        }
        return
      }

      success(res, {
        inspection: result.inspection,
        sku: result.sku,
      }, 201)
    } catch (err) {
      error(res, err)
    }
  }
)

router.get(
  '/sku/:skuId/inspections',
  authMiddleware(true),
  adminMiddleware,
  async (req: Request, res: Response) => {
    try {
      const skuId = parseInt(req.params.skuId, 10)
      if (isNaN(skuId) || skuId <= 0) {
        fail(res, '无效的SKU ID')
        return
      }

      const inspections = EquipmentRepo.listInspections(skuId)

      success(res, {
        skuId,
        list: inspections,
        total: inspections.length,
      })
    } catch (err) {
      error(res, err)
    }
  }
)

router.get(
  '/sku/:skuId/damages',
  authMiddleware(true),
  adminMiddleware,
  async (req: Request, res: Response) => {
    try {
      const skuId = parseInt(req.params.skuId, 10)
      if (isNaN(skuId) || skuId <= 0) {
        fail(res, '无效的SKU ID')
        return
      }

      const damages = EquipmentRepo.listDamages(skuId)

      success(res, {
        skuId,
        list: damages,
        total: damages.length,
      })
    } catch (err) {
      error(res, err)
    }
  }
)

export default router
