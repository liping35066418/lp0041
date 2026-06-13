import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { authMiddleware, adminMiddleware } from '../middleware/auth.js'
import { inventoryQueryLimiter } from '../middleware/rateLimit.js'
import { success, fail, error, successWithPagination, notFound } from '../lib/response.js'
import EquipmentRepo from '../repositories/EquipmentRepo.js'
import AvailabilityService from '../services/AvailabilityService.js'
import InventoryService from '../services/InventoryService.js'
import type {
  ListEquipmentFilters,
  CreateEquipmentData,
  UpdateEquipmentData,
} from '../types/index.js'
import { DamageLevel } from '../types/index.js'

const router = Router()

const listEquipmentSchema = z.object({
  categoryId: z.coerce.number().int().positive().optional(),
  keyword: z.string().min(1).max(100).optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
  sortBy: z
    .enum(['price_asc', 'price_desc', 'created_at_desc', 'name_asc'])
    .optional(),
})

const createEquipmentSchema = z.object({
  categoryId: z.number().int().positive(),
  name: z.string().min(1).max(200),
  description: z.string().max(5000).default(''),
  images: z.array(z.string()).default([]),
  brand: z.string().max(100).default(''),
  skus: z.array(
    z.object({
      specName: z.string().min(1).max(100),
      totalStock: z.number().int().nonnegative(),
      dailyPrice: z.number().nonnegative(),
      deposit: z.number().nonnegative(),
      originalPrice: z.number().nonnegative(),
    })
  ).min(1, '至少需要一个SKU规格'),
})

const updateEquipmentSchema = z.object({
  categoryId: z.number().int().positive().optional(),
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  images: z.array(z.string()).optional(),
  brand: z.string().max(100).optional(),
})

const availabilityQuerySchema = z.object({
  start: z.string().min(1, '缺少开始日期'),
  end: z.string().min(1, '缺少结束日期'),
})

const createDamageSchema = z.object({
  skuId: z.number().int().positive(),
  orderId: z.union([z.number().int().positive(), z.string().min(1), z.null()]).optional(),
  level: z.nativeEnum(DamageLevel, { message: '无效的损坏等级' }),
  description: z.string().max(2000).default(''),
  images: z.array(z.string()).default([]),
  reportedBy: z.number().int().positive().optional(),
})

router.get('/categories', async (_req: Request, res: Response) => {
  try {
    const categories = EquipmentRepo.listCategories()
    success(res, categories)
  } catch (err) {
    error(res, err)
  }
})

router.get('/', async (req: Request, res: Response) => {
  try {
    const parsed = listEquipmentSchema.safeParse(req.query)
    if (!parsed.success) {
      fail(res, `参数错误: ${parsed.error.errors[0].message}`)
      return
    }

    const filters = parsed.data as ListEquipmentFilters
    const result = EquipmentRepo.listEquipment(filters)

    successWithPagination(
      res,
      result.list,
      result.page,
      result.pageSize,
      result.total
    )
  } catch (err) {
    error(res, err)
  }
})

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10)
    if (isNaN(id) || id <= 0) {
      fail(res, '无效的装备ID')
      return
    }

    const equipment = EquipmentRepo.getEquipmentDetail(id)
    if (!equipment) {
      notFound(res, '装备')
      return
    }

    success(res, equipment)
  } catch (err) {
    error(res, err)
  }
})

router.get(
  '/:id/availability',
  inventoryQueryLimiter,
  async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id, 10)
      if (isNaN(id) || id <= 0) {
        fail(res, '无效的装备ID')
        return
      }

      const parsed = availabilityQuerySchema.safeParse(req.query)
      if (!parsed.success) {
        fail(res, `参数错误: ${parsed.error.errors[0].message}`)
        return
      }

      const { start, end } = parsed.data

      const equipment = EquipmentRepo.getEquipmentDetail(id)
      if (!equipment || !equipment.skus || equipment.skus.length === 0) {
        notFound(res, '装备或SKU规格')
        return
      }

      const availabilityMap = AvailabilityService.checkBatchAvailability(
        equipment.skus.map((sku) => ({
          skuId: sku.id,
          startDate: start,
          endDate: end,
          quantity: 1,
        }))
      )

      const results = equipment.skus.map((sku) => {
        const avail = availabilityMap.get(sku.id) || {
          available: false,
          conflictDates: [],
          maxAvailable: 0,
          totalStock: 0,
          rentedCount: 0,
        }
        return {
          skuId: sku.id,
          specName: sku.specName,
          dailyPrice: sku.dailyPrice,
          deposit: sku.deposit,
          ...avail,
        }
      })

      success(res, {
        equipmentId: id,
        startDate: start,
        endDate: end,
        skus: results,
      })
    } catch (err) {
      error(res, err)
    }
  }
)

router.post(
  '/',
  authMiddleware(true),
  adminMiddleware,
  async (req: Request, res: Response) => {
    try {
      const parsed = createEquipmentSchema.safeParse(req.body)
      if (!parsed.success) {
        const firstError = parsed.error.errors[0]
        const path = firstError.path.join('.') || 'body'
        fail(res, `参数错误 [${path}]: ${firstError.message}`)
        return
      }

      const data = parsed.data as CreateEquipmentData
      const created = EquipmentRepo.createEquipment(data)

      success(res, created, 201)
    } catch (err) {
      error(res, err)
    }
  }
)

router.put(
  '/:id',
  authMiddleware(true),
  adminMiddleware,
  async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id, 10)
      if (isNaN(id) || id <= 0) {
        fail(res, '无效的装备ID')
        return
      }

      const parsed = updateEquipmentSchema.safeParse(req.body)
      if (!parsed.success) {
        const firstError = parsed.error.errors[0]
        const path = firstError.path.join('.') || 'body'
        fail(res, `参数错误 [${path}]: ${firstError.message}`)
        return
      }

      const data = parsed.data as UpdateEquipmentData
      const updated = EquipmentRepo.updateEquipment(id, data)

      if (!updated) {
        notFound(res, '装备')
        return
      }

      success(res, updated)
    } catch (err) {
      error(res, err)
    }
  }
)

router.post(
  '/:id/damage',
  authMiddleware(true),
  adminMiddleware,
  async (req: Request, res: Response) => {
    try {
      const equipmentId = parseInt(req.params.id, 10)
      if (isNaN(equipmentId) || equipmentId <= 0) {
        fail(res, '无效的装备ID')
        return
      }

      const parsed = createDamageSchema.safeParse(req.body)
      if (!parsed.success) {
        const firstError = parsed.error.errors[0]
        const path = firstError.path.join('.') || 'body'
        fail(res, `参数错误 [${path}]: ${firstError.message}`)
        return
      }

      const sku = EquipmentRepo.getSKUById(parsed.data.skuId)
      if (!sku) {
        notFound(res, 'SKU规格')
        return
      }

      const operatorId = parsed.data.reportedBy ?? (req as Request & { user?: { id?: number } }).user?.id ?? 1

      const result = InventoryService.registerDamage(
        parsed.data.skuId,
        parsed.data.level,
        parsed.data.description,
        parsed.data.images,
        operatorId,
        parsed.data.orderId ?? null
      )

      if (!result.success) {
        fail(res, result.error || '损坏登记失败')
        return
      }

      const compensationAmount = InventoryService.calculateDamageCompensation(
        sku.originalPrice,
        parsed.data.level
      )

      success(res, {
        damage: result.damage,
        sku: result.sku,
        compensationAmount,
      }, 201)
    } catch (err) {
      error(res, err)
    }
  }
)

export default router
