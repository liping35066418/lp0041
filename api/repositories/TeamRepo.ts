import type Database from 'better-sqlite3'
import db from '../lib/db.js'
import type {
  TeamRoute,
  TeamActivity,
  Enrollment,
  Participant,
  Coupon,
  Package,
  Order,
} from '../types/index.js'
import { ActivityStatus, CouponType, PackageType, OrderStatus } from '../types/index.js'

interface TeamRouteRow {
  id: number
  name: string
  difficulty: number
  days: number
  description: string
  itinerary_json: string
  base_price: number
  min_group_size: number
  max_group_size: number
}

interface TeamActivityRow {
  id: number
  route_id: number
  start_date: string
  end_date: string
  min_people: number
  max_people: number
  enrolled_count: number
  status: string
  deadline: string
}

interface EnrollmentRow {
  id: number
  activity_id: number
  order_id: string
  contact_name: string
  contact_phone: string
  participants_json: string
}

interface CouponRow {
  id: number
  code: string
  name: string
  type: string
  value: number
  min_amount: number
  valid_from: string | null
  valid_to: string | null
  used_count: number
  max_count: number
  stackable: number
}

interface PackageRow {
  id: number
  name: string
  type: string
  min_people: number
  discount_rate: number
  stackable: number
  valid_from: string | null
  valid_to: string | null
}

function mapRouteRow(row: TeamRouteRow): TeamRoute {
  return {
    id: row.id,
    name: row.name,
    difficulty: row.difficulty as 1 | 2 | 3 | 4 | 5,
    days: row.days,
    description: row.description,
    itinerary: JSON.parse(row.itinerary_json) as Array<{
      day: number
      title: string
      content: string
    }>,
    basePrice: row.base_price,
    minGroupSize: row.min_group_size,
    maxGroupSize: row.max_group_size,
  }
}

function mapActivityRow(row: TeamActivityRow): TeamActivity {
  return {
    id: row.id,
    routeId: row.route_id,
    startDate: row.start_date,
    endDate: row.end_date,
    minPeople: row.min_people,
    maxPeople: row.max_people,
    enrolledCount: row.enrolled_count,
    status: row.status as ActivityStatus,
    deadline: row.deadline,
  }
}

function mapEnrollmentRow(row: EnrollmentRow): Enrollment {
  return {
    id: row.id,
    activityId: row.activity_id,
    orderId: row.order_id,
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    participants: JSON.parse(row.participants_json) as Participant[],
  }
}

function mapCouponRow(row: CouponRow): Coupon {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    type: row.type as CouponType,
    value: row.value,
    minAmount: row.min_amount,
    validFrom: row.valid_from ?? '',
    validTo: row.valid_to ?? '',
    usedCount: row.used_count,
    maxCount: row.max_count,
    stackable: Boolean(row.stackable),
  }
}

function mapPackageRow(row: PackageRow): Package {
  return {
    id: row.id,
    name: row.name,
    type: row.type as PackageType,
    minPeople: row.min_people,
    discountRate: row.discount_rate,
    stackable: Boolean(row.stackable),
    validFrom: row.valid_from ?? '',
    validTo: row.valid_to ?? '',
  }
}

export interface CreateEnrollmentData {
  activityId: number
  orderId: string
  contactName: string
  contactPhone: string
  participants: Participant[]
}

class TeamRepo {
  private db: Database.Database

  constructor() {
    this.db = db
  }

  listRoutes(): TeamRoute[] {
    const rows = this.db.prepare('SELECT * FROM team_route ORDER BY id ASC').all() as TeamRouteRow[]
    return rows.map(mapRouteRow)
  }

  getRouteDetail(id: number): TeamRoute | null {
    const row = this.db.prepare('SELECT * FROM team_route WHERE id = ?').get(id) as
      | TeamRouteRow
      | undefined
    return row ? mapRouteRow(row) : null
  }

  listActivities(status?: ActivityStatus): TeamActivity[] {
    if (status) {
      const rows = this.db
        .prepare('SELECT * FROM team_activity WHERE status = ? ORDER BY start_date ASC')
        .all(status) as TeamActivityRow[]
      return rows.map(mapActivityRow)
    }
    const rows = this.db
      .prepare('SELECT * FROM team_activity ORDER BY start_date ASC')
      .all() as TeamActivityRow[]
    return rows.map(mapActivityRow)
  }

  getActivityDetail(id: number): (TeamActivity & { route?: TeamRoute }) | null {
    const activityRow = this.db.prepare('SELECT * FROM team_activity WHERE id = ?').get(id) as
      | TeamActivityRow
      | undefined
    if (!activityRow) return null

    const activity = mapActivityRow(activityRow)
    const route = this.getRouteDetail(activity.routeId)

    return { ...activity, route }
  }

  createEnrollment(data: CreateEnrollmentData): Enrollment {
    const stmt = this.db.prepare(
      `INSERT INTO enrollment (activity_id, order_id, contact_name, contact_phone, participants_json)
       VALUES (?, ?, ?, ?, ?)`,
    )
    const info = stmt.run(
      data.activityId,
      data.orderId,
      data.contactName,
      data.contactPhone,
      JSON.stringify(data.participants),
    )

    const row = this.db.prepare('SELECT * FROM enrollment WHERE id = ?').get(
      info.lastInsertRowid,
    ) as EnrollmentRow
    return mapEnrollmentRow(row)
  }

  listEnrollments(activityId: number): Enrollment[] {
    const rows = this.db
      .prepare('SELECT * FROM enrollment WHERE activity_id = ? ORDER BY id ASC')
      .all(activityId) as EnrollmentRow[]
    return rows.map(mapEnrollmentRow)
  }

  confirmActivity(activityId: number): {
    success: boolean
    updatedOrders: number
  } {
    const tx = this.db.transaction(() => {
      const actResult = this.db
        .prepare("UPDATE team_activity SET status = 'confirmed' WHERE id = ? AND status = 'recruiting'")
        .run(activityId)
      if (actResult.changes === 0) {
        return { success: false, updatedOrders: 0 }
      }

      const enrollments = this.db
        .prepare('SELECT order_id FROM enrollment WHERE activity_id = ?')
        .all(activityId) as Array<{ order_id: string }>

      let updatedOrders = 0
      for (const enr of enrollments) {
        const r = this.db
          .prepare("UPDATE user_order SET status = 'paid', updated_at = datetime('now') WHERE id = ? AND status = 'pending_payment'")
          .run(enr.order_id)
        updatedOrders += r.changes
      }

      return { success: true, updatedOrders }
    })

    return tx() as { success: boolean; updatedOrders: number }
  }

  updateActivityEnrolledCount(activityId: number, delta: number): boolean {
    const result = this.db
      .prepare(
        `UPDATE team_activity SET enrolled_count = enrolled_count + ? WHERE id = ? AND enrolled_count + ? <= max_people`,
      )
      .run(delta, activityId, delta)
    return result.changes > 0
  }

  listCoupons(validOnly: boolean = false): Coupon[] {
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ')

    if (validOnly) {
      const rows = this.db
        .prepare(
          `SELECT * FROM coupon
           WHERE (valid_from IS NULL OR valid_from <= ?)
             AND (valid_to IS NULL OR valid_to >= ?)
             AND used_count < max_count`,
        )
        .all(now, now) as CouponRow[]
      return rows.map(mapCouponRow)
    }
    const rows = this.db.prepare('SELECT * FROM coupon ORDER BY id ASC').all() as CouponRow[]
    return rows.map(mapCouponRow)
  }

  getCouponByCode(code: string): Coupon | null {
    const row = this.db.prepare('SELECT * FROM coupon WHERE code = ?').get(code) as
      | CouponRow
      | undefined
    return row ? mapCouponRow(row) : null
  }

  useCoupon(couponId: number, orderId: string): boolean {
    const tx = this.db.transaction(() => {
      const coupon = this.db.prepare(
        'SELECT used_count, max_count FROM coupon WHERE id = ?',
      ).get(couponId) as { used_count: number; max_count: number } | undefined
      if (!coupon || coupon.used_count >= coupon.max_count) {
        return false
      }

      this.db.prepare('UPDATE coupon SET used_count = used_count + 1 WHERE id = ?').run(couponId)
      this.db
        .prepare('INSERT INTO order_coupon (coupon_id, order_id) VALUES (?, ?)')
        .run(couponId, orderId)
      return true
    })

    return tx() as boolean
  }

  listPackages(validOnly: boolean = false): Package[] {
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ')

    if (validOnly) {
      const rows = this.db
        .prepare(
          `SELECT * FROM package
           WHERE (valid_from IS NULL OR valid_from <= ?)
             AND (valid_to IS NULL OR valid_to >= ?)`,
        )
        .all(now, now) as PackageRow[]
      return rows.map(mapPackageRow)
    }
    const rows = this.db.prepare('SELECT * FROM package ORDER BY id ASC').all() as PackageRow[]
    return rows.map(mapPackageRow)
  }

  getActivityEnrollmentOrderIds(activityId: number): string[] {
    const rows = this.db
      .prepare('SELECT order_id FROM enrollment WHERE activity_id = ?')
      .all(activityId) as Array<{ order_id: string }>
    return rows.map((r) => r.order_id)
  }

  getExpiredRecruitingActivities(deadline: string): TeamActivity[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM team_activity WHERE status = 'recruiting' AND deadline < ?`,
      )
      .all(deadline) as TeamActivityRow[]
    return rows.map(mapActivityRow)
  }

  cancelActivity(activityId: number): string[] {
    const tx = this.db.transaction(() => {
      this.db
        .prepare("UPDATE team_activity SET status = 'cancelled' WHERE id = ?")
        .run(activityId)

      const enrollments = this.db
        .prepare('SELECT order_id FROM enrollment WHERE activity_id = ?')
        .all(activityId) as Array<{ order_id: string }>

      for (const enr of enrollments) {
        this.db
          .prepare("UPDATE user_order SET status = 'refunded', updated_at = datetime('now') WHERE id = ?")
          .run(enr.order_id)
      }

      return enrollments.map((e) => e.order_id)
    })

    return tx() as string[]
  }

  getOrdersByStatus(status: OrderStatus): Order[] {
    const { OrderRepo } = { OrderRepo: undefined }
    void OrderRepo
    return []
  }
}

export default new TeamRepo()
