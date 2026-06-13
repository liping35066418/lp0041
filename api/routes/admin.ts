import { Router, type Response } from 'express'
import dayjs from 'dayjs'
import db from '../lib/db.js'
import { authMiddleware, adminMiddleware } from '../middleware/auth.js'
import type { AuthRequest } from '../middleware/auth.js'
import { success, error } from '../lib/response.js'
import { OrderStatus, ActivityStatus } from '../types/index.js'
import type { AdminOverviewStats } from '../types/index.js'

const router = Router()

router.get(
  '/stats/overview',
  authMiddleware(true),
  adminMiddleware,
  async (_req: AuthRequest, res: Response) => {
    try {
      const today = dayjs().format('YYYY-MM-DD')
      const todayStart = `${today} 00:00:00`
      const todayEnd = `${today} 23:59:59`

      const todayStats = db
        .prepare(
          `SELECT 
            COALESCE(SUM(CASE WHEN status IN ('paid', 'renting', 'pending_return', 'inspecting', 'compensating', 'completed') 
                 AND created_at BETWEEN ? AND ? THEN total_amount ELSE 0 END), 0) as today_revenue,
            COUNT(CASE WHEN created_at BETWEEN ? AND ? THEN 1 END) as today_order_count
           FROM user_order`,
        )
        .get(todayStart, todayEnd, todayStart, todayEnd) as {
        today_revenue: number
        today_order_count: number
      }

      const rentingCount = (
        db.prepare("SELECT COUNT(*) as cnt FROM user_order WHERE status = ?").get(
          OrderStatus.RENTING,
        ) as { cnt: number }
      ).cnt

      const pendingInspectionCount = (
        db.prepare("SELECT COUNT(*) as cnt FROM user_order WHERE status = ?").get(
          OrderStatus.INSPECTING,
        ) as { cnt: number }
      ).cnt

      const ongoingActivityCount = (
        db
          .prepare(
            `SELECT COUNT(*) as cnt FROM team_activity 
             WHERE status IN (?, ?)`,
          )
          .get(ActivityStatus.RECRUITING, ActivityStatus.CONFIRMED) as { cnt: number }
      ).cnt

      const weeklyTrend: AdminOverviewStats['weeklyTrend'] = []
      for (let i = 6; i >= 0; i--) {
        const date = dayjs().subtract(i, 'day').format('YYYY-MM-DD')
        const dateStart = `${date} 00:00:00`
        const dateEnd = `${date} 23:59:59`

        const dayStats = db
          .prepare(
            `SELECT 
              COALESCE(SUM(CASE WHEN status IN ('paid', 'renting', 'pending_return', 'inspecting', 'compensating', 'completed')
                   AND created_at BETWEEN ? AND ? THEN total_amount ELSE 0 END), 0) as revenue,
              COUNT(CASE WHEN created_at BETWEEN ? AND ? THEN 1 END) as order_count
             FROM user_order`,
          )
          .get(dateStart, dateEnd, dateStart, dateEnd) as {
          revenue: number
          order_count: number
        }

        weeklyTrend.push({
          date,
          revenue: Math.round((dayStats.revenue || 0) * 100) / 100,
          orderCount: dayStats.order_count ?? 0,
        })
      }

      const stats: AdminOverviewStats = {
        todayRevenue: Math.round((todayStats.today_revenue || 0) * 100) / 100,
        todayOrderCount: todayStats.today_order_count ?? 0,
        rentingCount,
        pendingInspectionCount,
        ongoingActivityCount,
        weeklyTrend,
      }

      success(res, stats)
    } catch (err) {
      error(res, err)
    }
  },
)

export default router
