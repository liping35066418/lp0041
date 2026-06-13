import type Database from 'better-sqlite3'
import db from '../lib/db.js'
import type {
  EquipmentCategory,
  EquipmentCategoryNode,
  DamageRecord,
  InspectionRecord,
  ListEquipmentFilters,
  PaginatedResult,
  CreateEquipmentData,
  UpdateEquipmentData,
  CreateDamageData,
  CreateInspectionData,
  EquipmentSKUWithStatus,
  EquipmentWithCategory,
} from '../types/index.js'
import { SkuStatus } from '../types/index.js'

interface CategoryRow {
  id: number
  name: string
  icon: string | null
  parent_id: number | null
  sort: number
}

interface EquipmentRow {
  id: number
  category_id: number
  name: string
  description: string | null
  images_json: string
  brand: string | null
  category_name?: string
  created_at?: string
  updated_at?: string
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

interface DamageRow {
  id: number
  sku_id: number
  order_id: string | null
  level: string
  description: string | null
  images_json: string
  reported_by: number
  created_at: string
  sku_spec_name?: string
  equipment_name?: string
}

interface InspectionRow {
  id: number
  sku_id: number
  order_id: string | null
  status_result: string
  notes: string | null
  images_json: string
  inspector_id: number
  created_at: string
  sku_spec_name?: string
  equipment_name?: string
}

function mapCategory(row: CategoryRow): EquipmentCategory {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon ?? '',
    parentId: row.parent_id,
    sort: row.sort,
  }
}

function mapEquipment(row: EquipmentRow): EquipmentWithCategory {
  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description ?? '',
    images: (() => {
      try {
        return JSON.parse(row.images_json || '[]') as string[]
      } catch {
        return []
      }
    })(),
    brand: row.brand ?? '',
    categoryName: row.category_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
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

function mapDamage(row: DamageRow): DamageRecord {
  return {
    id: row.id,
    skuId: row.sku_id,
    orderId: row.order_id,
    level: row.level as DamageRecord['level'],
    description: row.description ?? '',
    images: (() => {
      try {
        return JSON.parse(row.images_json || '[]') as string[]
      } catch {
        return []
      }
    })(),
    reportedBy: row.reported_by,
    createdAt: row.created_at,
    skuSpecName: row.sku_spec_name,
    equipmentName: row.equipment_name,
  }
}

function mapInspection(row: InspectionRow): InspectionRecord {
  return {
    id: row.id,
    skuId: row.sku_id,
    orderId: row.order_id,
    statusResult: row.status_result,
    notes: row.notes ?? '',
    images: (() => {
      try {
        return JSON.parse(row.images_json || '[]') as string[]
      } catch {
        return []
      }
    })(),
    inspectorId: row.inspector_id,
    createdAt: row.created_at,
    skuSpecName: row.sku_spec_name,
    equipmentName: row.equipment_name,
  }
}

class EquipmentRepo {
  private db: Database.Database

  constructor() {
    this.db = db
  }

  listCategories(): EquipmentCategoryNode[] {
    const rows = this.db
      .prepare(
        `SELECT id, name, icon, parent_id, sort 
         FROM equipment_category 
         ORDER BY sort ASC, id ASC`
      )
      .all() as CategoryRow[]

    const categories = rows.map(mapCategory)
    return this.buildCategoryTree(categories, null)
  }

  private buildCategoryTree(
    categories: EquipmentCategory[],
    parentId: number | null
  ): EquipmentCategoryNode[] {
    return categories
      .filter((c) => c.parentId === parentId)
      .sort((a, b) => a.sort - b.sort)
      .map((c) => ({
        ...c,
        children: this.buildCategoryTree(categories, c.id),
      }))
  }

  listEquipment(filters: ListEquipmentFilters): PaginatedResult<EquipmentWithCategory> {
    const page = filters.page ?? 1
    const pageSize = filters.pageSize ?? 20
    const offset = (page - 1) * pageSize

    const conditions: string[] = []
    const params: unknown[] = []

    if (filters.categoryId != null) {
      conditions.push('e.category_id = ?')
      params.push(filters.categoryId)
    }

    if (filters.keyword) {
      conditions.push('(e.name LIKE ? OR e.description LIKE ? OR e.brand LIKE ?)')
      const kw = `%${filters.keyword}%`
      params.push(kw, kw, kw)
    }

    if (filters.minPrice != null) {
      conditions.push(
        `EXISTS (SELECT 1 FROM equipment_sku s WHERE s.equipment_id = e.id AND s.daily_price >= ?)`
      )
      params.push(filters.minPrice)
    }

    if (filters.maxPrice != null) {
      conditions.push(
        `EXISTS (SELECT 1 FROM equipment_sku s WHERE s.equipment_id = e.id AND s.daily_price <= ?)`
      )
      params.push(filters.maxPrice)
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

    let orderClause = 'ORDER BY e.rowid DESC'
    switch (filters.sortBy) {
      case 'price_asc':
        orderClause =
          'ORDER BY COALESCE((SELECT MIN(daily_price) FROM equipment_sku WHERE equipment_id = e.id), 0) ASC'
        break
      case 'price_desc':
        orderClause =
          'ORDER BY COALESCE((SELECT MIN(daily_price) FROM equipment_sku WHERE equipment_id = e.id), 0) DESC'
        break
      case 'name_asc':
        orderClause = 'ORDER BY e.name ASC'
        break
      case 'created_at_desc':
      default:
        orderClause = 'ORDER BY e.rowid DESC'
    }

    const countRow = this.db
      .prepare(
        `SELECT COUNT(DISTINCT e.id) as count 
         FROM equipment e 
         LEFT JOIN equipment_category c ON e.category_id = c.id 
         ${whereClause}`
      )
      .get(...params) as { count: number }

    const rows = this.db
      .prepare(
        `SELECT e.*, c.name as category_name 
         FROM equipment e 
         LEFT JOIN equipment_category c ON e.category_id = c.id 
         ${whereClause} 
         ${orderClause} 
         LIMIT ? OFFSET ?`
      )
      .all(...params, pageSize, offset) as EquipmentRow[]

    const equipments = rows.map(mapEquipment)
    const ids = equipments.map((e) => e.id)

    if (ids.length > 0) {
      const placeholders = ids.map(() => '?').join(',')
      const skuRows = this.db
        .prepare(
          `SELECT * FROM equipment_sku 
           WHERE equipment_id IN (${placeholders}) 
           ORDER BY id ASC`
        )
        .all(...ids) as SKURow[]

      const skusByEquip = new Map<number, EquipmentSKUWithStatus[]>()
      for (const s of skuRows) {
        const sku = mapSKU(s)
        if (!skusByEquip.has(sku.equipmentId)) {
          skusByEquip.set(sku.equipmentId, [])
        }
        skusByEquip.get(sku.equipmentId)!.push(sku)
      }

      for (const eq of equipments) {
        eq.skus = skusByEquip.get(eq.id) || []
      }
    }

    return {
      list: equipments,
      total: countRow.count,
      page,
      pageSize,
      totalPages: Math.ceil(countRow.count / pageSize),
    }
  }

  getEquipmentDetail(id: number): (EquipmentWithCategory & { skus?: EquipmentSKUWithStatus[] }) | null {
    const row = this.db
      .prepare(
        `SELECT e.*, c.name as category_name 
         FROM equipment e 
         LEFT JOIN equipment_category c ON e.category_id = c.id 
         WHERE e.id = ?`
      )
      .get(id) as EquipmentRow | undefined

    if (!row) return null

    const equipment = mapEquipment(row)

    const skuRows = this.db
      .prepare('SELECT * FROM equipment_sku WHERE equipment_id = ? ORDER BY id ASC')
      .all(id) as SKURow[]

    equipment.skus = skuRows.map(mapSKU)

    return equipment
  }

  getSKUById(id: number): EquipmentSKUWithStatus | null {
    const row = this.db
      .prepare('SELECT * FROM equipment_sku WHERE id = ?')
      .get(id) as SKURow | undefined

    return row ? mapSKU(row) : null
  }

  createEquipment(data: CreateEquipmentData): EquipmentWithCategory & { skus?: EquipmentSKUWithStatus[] } {
    const createTx = this.db.transaction(() => {
      const equipInfo = this.db
        .prepare(
          `INSERT INTO equipment (category_id, name, description, images_json, brand) 
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(
          data.categoryId,
          data.name,
          data.description,
          JSON.stringify(data.images),
          data.brand
        )

      const equipmentId = equipInfo.lastInsertRowid as number
      const insertSku = this.db.prepare(
        `INSERT INTO equipment_sku (equipment_id, spec_name, total_stock, daily_price, deposit, original_price) 
         VALUES (?, ?, ?, ?, ?, ?)`
      )

      for (const sku of data.skus) {
        insertSku.run(
          equipmentId,
          sku.specName,
          sku.totalStock,
          sku.dailyPrice,
          sku.deposit,
          sku.originalPrice
        )
      }

      return equipmentId
    })

    const equipmentId = createTx() as number
    return this.getEquipmentDetail(equipmentId)!
  }

  updateEquipment(
    id: number,
    data: UpdateEquipmentData
  ): (EquipmentWithCategory & { skus?: EquipmentSKUWithStatus[] }) | null {
    const fields: string[] = []
    const params: unknown[] = []

    if (data.categoryId != null) {
      fields.push('category_id = ?')
      params.push(data.categoryId)
    }
    if (data.name != null) {
      fields.push('name = ?')
      params.push(data.name)
    }
    if (data.description != null) {
      fields.push('description = ?')
      params.push(data.description)
    }
    if (data.images != null) {
      fields.push('images_json = ?')
      params.push(JSON.stringify(data.images))
    }
    if (data.brand != null) {
      fields.push('brand = ?')
      params.push(data.brand)
    }

    if (fields.length === 0) {
      return this.getEquipmentDetail(id)
    }

    params.push(id)

    const result = this.db
      .prepare(`UPDATE equipment SET ${fields.join(', ')} WHERE id = ?`)
      .run(...params)

    if (result.changes === 0) return null

    return this.getEquipmentDetail(id)
  }

  listDamages(skuId?: number): DamageRecord[] {
    let sql = `SELECT d.*, s.spec_name as sku_spec_name, e.name as equipment_name 
               FROM damage_record d 
               LEFT JOIN equipment_sku s ON d.sku_id = s.id 
               LEFT JOIN equipment e ON s.equipment_id = e.id`
    const params: unknown[] = []

    if (skuId != null) {
      sql += ' WHERE d.sku_id = ?'
      params.push(skuId)
    }

    sql += ' ORDER BY d.created_at DESC'

    const rows = this.db.prepare(sql).all(...params) as DamageRow[]
    return rows.map(mapDamage)
  }

  createDamage(data: CreateDamageData): DamageRecord {
    const result = this.db
      .prepare(
        `INSERT INTO damage_record (sku_id, order_id, level, description, images_json, reported_by) 
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        data.skuId,
        data.orderId ?? null,
        data.level,
        data.description,
        JSON.stringify(data.images),
        data.reportedBy
      )

    const id = result.lastInsertRowid as number
    const row = this.db
      .prepare(
        `SELECT d.*, s.spec_name as sku_spec_name, e.name as equipment_name 
         FROM damage_record d 
         LEFT JOIN equipment_sku s ON d.sku_id = s.id 
         LEFT JOIN equipment e ON s.equipment_id = e.id 
         WHERE d.id = ?`
      )
      .get(id) as DamageRow

    return mapDamage(row)
  }

  listInspections(skuId?: number): InspectionRecord[] {
    let sql = `SELECT i.*, s.spec_name as sku_spec_name, e.name as equipment_name 
               FROM inspection_record i 
               LEFT JOIN equipment_sku s ON i.sku_id = s.id 
               LEFT JOIN equipment e ON s.equipment_id = e.id`
    const params: unknown[] = []

    if (skuId != null) {
      sql += ' WHERE i.sku_id = ?'
      params.push(skuId)
    }

    sql += ' ORDER BY i.created_at DESC'

    const rows = this.db.prepare(sql).all(...params) as InspectionRow[]
    return rows.map(mapInspection)
  }

  createInspection(data: CreateInspectionData): InspectionRecord {
    const result = this.db
      .prepare(
        `INSERT INTO inspection_record (sku_id, order_id, status_result, notes, images_json, inspector_id) 
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        data.skuId,
        data.orderId ?? null,
        data.statusResult,
        data.notes,
        JSON.stringify(data.images ?? []),
        data.inspectorId
      )

    const id = result.lastInsertRowid as number
    const row = this.db
      .prepare(
        `SELECT i.*, s.spec_name as sku_spec_name, e.name as equipment_name 
         FROM inspection_record i 
         LEFT JOIN equipment_sku s ON i.sku_id = s.id 
         LEFT JOIN equipment e ON s.equipment_id = e.id 
         WHERE i.id = ?`
      )
      .get(id) as InspectionRow

    return mapInspection(row)
  }

  updateSkuStatus(skuId: number, status: SkuStatus): EquipmentSKUWithStatus | null {
    const result = this.db
      .prepare('UPDATE equipment_sku SET status = ? WHERE id = ?')
      .run(status, skuId)

    if (result.changes === 0) return null
    return this.getSKUById(skuId)
  }

  transaction<T>(fn: (tx: Database.Database) => T): T {
    const transaction = this.db.transaction(fn)
    return transaction(this.db) as T
  }
}

export default new EquipmentRepo()
