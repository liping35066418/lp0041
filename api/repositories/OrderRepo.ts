import type Database from 'better-sqlite3'
import db from '../lib/db.js'
import type {
  Order,
  OrderItem,
  DiscountApplied,
  PaymentSplit,
  RentalPeriod,
  Compensation,
  DamageLevel,
} from '../types/index.js'
import { OrderStatus } from '../types/index.js'

interface OrderRow {
  id: string
  user_id: number
  order_no: string
  items_json: string
  total_amount: number
  discount_amount: number
  discounts_json: string
  payment_split_json: string
  rental_deposit_total: number
  status: string
  compensation_amount: number
  actual_return_date: string | null
  overdue_fee: number
  created_at: string
  updated_at: string
}

function mapOrderRow(row: OrderRow): Order {
  return {
    id: row.id,
    userId: row.user_id,
    orderNo: row.order_no,
    items: JSON.parse(row.items_json) as OrderItem[],
    totalAmount: row.total_amount,
    discountAmount: row.discount_amount,
    discounts: JSON.parse(row.discounts_json) as DiscountApplied[],
    paymentSplit: JSON.parse(row.payment_split_json) as PaymentSplit,
    rentalDepositTotal: row.rental_deposit_total,
    status: row.status as OrderStatus,
    compensationAmount: row.compensation_amount,
    actualReturnDate: row.actual_return_date ?? undefined,
    overdueFee: row.overdue_fee,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export interface ListOrdersParams {
  userId?: number
  status?: OrderStatus
  page?: number
  pageSize?: number
}

export interface CreateOrderData {
  id: string
  userId: number
  orderNo: string
  items: OrderItem[]
  totalAmount: number
  discountAmount: number
  discounts: DiscountApplied[]
  paymentSplit: PaymentSplit
  rentalDepositTotal: number
}

export interface CreateCompensationData {
  orderId: string
  skuId?: number
  damageLevel: DamageLevel
  amount: number
  description?: string
}

class OrderRepo {
  private db: Database.Database

  constructor() {
    this.db = db
  }

  listOrders(params: ListOrdersParams = {}): { orders: Order[]; total: number } {
    const { userId, status, page = 1, pageSize = 20 } = params
    const conditions: string[] = []
    const args: unknown[] = []

    if (userId !== undefined) {
      conditions.push('user_id = ?')
      args.push(userId)
    }
    if (status !== undefined) {
      conditions.push('status = ?')
      args.push(status)
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

    const countStmt = this.db.prepare(
      `SELECT COUNT(*) as cnt FROM user_order ${whereClause}`,
    )
    const total = (countStmt.get(...args) as { cnt: number }).cnt

    const offset = (page - 1) * pageSize
    const stmt = this.db.prepare(
      `SELECT * FROM user_order ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    )
    const rows = stmt.all(...args, pageSize, offset) as OrderRow[]
    const orders = rows.map(mapOrderRow)

    return { orders, total }
  }

  getOrderById(id: string): Order | null {
    const row = this.db.prepare('SELECT * FROM user_order WHERE id = ?').get(id) as
      | OrderRow
      | undefined
    return row ? mapOrderRow(row) : null
  }

  getOrderByNo(orderNo: string): Order | null {
    const row = this.db.prepare('SELECT * FROM user_order WHERE order_no = ?').get(
      orderNo,
    ) as OrderRow | undefined
    return row ? mapOrderRow(row) : null
  }

  createOrder(tx: Database.Database, data: CreateOrderData): Order {
    const d = tx ?? this.db
    d.prepare(
      `INSERT INTO user_order (
        id, user_id, order_no, items_json, total_amount, discount_amount,
        discounts_json, payment_split_json, rental_deposit_total, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      data.id,
      data.userId,
      data.orderNo,
      JSON.stringify(data.items),
      data.totalAmount,
      data.discountAmount,
      JSON.stringify(data.discounts),
      JSON.stringify(data.paymentSplit),
      data.rentalDepositTotal,
      OrderStatus.PENDING_PAYMENT,
    )

    for (const item of data.items) {
      if (item.skuId !== undefined && item.type !== 'team_package') {
        d.prepare(
          `INSERT INTO rental_period (order_id, sku_id, start_date, end_date, quantity, status)
           VALUES (?, ?, ?, ?, ?, 'active')`,
        ).run(data.id, item.skuId, item.startDate, item.endDate, item.quantity)
      }
    }

    const row = d.prepare('SELECT * FROM user_order WHERE id = ?').get(data.id) as OrderRow
    return mapOrderRow(row)
  }

  updateOrderStatus(id: string, status: OrderStatus): boolean {
    const result = this.db
      .prepare('UPDATE user_order SET status = ?, updated_at = datetime(\'now\') WHERE id = ?')
      .run(status, id)
    return result.changes > 0
  }

  getOverdueOrders(today: string): Order[] {
    const rows = this.db
      .prepare(
        `SELECT DISTINCT o.* FROM user_order o
         INNER JOIN rental_period rp ON o.id = rp.order_id
         WHERE o.status = ? AND rp.end_date < ? AND rp.status = 'active'`,
      )
      .all(OrderStatus.RENTING, today) as OrderRow[]
    return rows.map(mapOrderRow)
  }

  createCompensation(data: CreateCompensationData): Compensation {
    const stmt = this.db.prepare(
      `INSERT INTO compensation (order_id, sku_id, damage_level, amount, description, status)
       VALUES (?, ?, ?, ?, ?, 'pending')`,
    )
    const info = stmt.run(
      data.orderId,
      data.skuId ?? null,
      data.damageLevel,
      data.amount,
      data.description ?? null,
    )

    const row = this.db.prepare('SELECT * FROM compensation WHERE id = ?').get(
      info.lastInsertRowid,
    ) as {
      id: number
      order_id: string
      sku_id: number
      damage_level: DamageLevel
      amount: number
      description: string | null
      status: string
      created_at: string
    }

    return {
      id: row.id,
      orderId: row.order_id,
      skuId: row.sku_id,
      damageLevel: row.damage_level,
      amount: row.amount,
      description: row.description ?? '',
      status: row.status,
      createdAt: row.created_at,
    }
  }

  getRentalPeriods(orderId: string): RentalPeriod[] {
    const rows = this.db
      .prepare('SELECT * FROM rental_period WHERE order_id = ?')
      .all(orderId) as Array<{
      id: number
      order_id: string
      sku_id: number
      start_date: string
      end_date: string
      quantity: number
      status: string
    }>

    return rows.map((r) => ({
      id: r.id,
      orderId: r.order_id,
      skuId: r.sku_id,
      startDate: r.start_date,
      endDate: r.end_date,
      quantity: r.quantity,
      status: r.status,
    }))
  }

  getCompensations(orderId: string): Compensation[] {
    const rows = this.db
      .prepare('SELECT * FROM compensation WHERE order_id = ?')
      .all(orderId) as Array<{
      id: number
      order_id: string
      sku_id: number
      damage_level: DamageLevel
      amount: number
      description: string | null
      status: string
      created_at: string
    }>

    return rows.map((r) => ({
      id: r.id,
      orderId: r.order_id,
      skuId: r.sku_id,
      damageLevel: r.damage_level,
      amount: r.amount,
      description: r.description ?? '',
      status: r.status,
      createdAt: r.created_at,
    }))
  }

  updateOrderCompensation(
    id: string,
    compensationAmount: number,
    status?: OrderStatus,
  ): boolean {
    if (status) {
      const result = this.db
        .prepare(
          `UPDATE user_order SET compensation_amount = ?, status = ?, updated_at = datetime('now')
           WHERE id = ?`,
        )
        .run(compensationAmount, status, id)
      return result.changes > 0
    }
    const result = this.db
      .prepare(
        `UPDATE user_order SET compensation_amount = ?, updated_at = datetime('now') WHERE id = ?`,
      )
      .run(compensationAmount, id)
    return result.changes > 0
  }

  updateOrderReturnDate(id: string, actualReturnDate: string, overdueFee: number): boolean {
    const result = this.db
      .prepare(
        `UPDATE user_order SET actual_return_date = ?, overdue_fee = ?, updated_at = datetime('now')
         WHERE id = ?`,
      )
      .run(actualReturnDate, overdueFee, id)
    return result.changes > 0
  }

  transaction<T>(fn: (tx: Database.Database) => T): T {
    const transaction = this.db.transaction(fn)
    return transaction(this.db) as T
  }
}

export default new OrderRepo()
