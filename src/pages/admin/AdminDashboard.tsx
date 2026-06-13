import { useState, useEffect } from 'react'
import { Link, Navigate } from 'react-router-dom'
import {
  DollarSign,
  Package,
  ClipboardCheck,
  Mountain,
  TrendingUp,
  ArrowRight,
  BarChart3,
  Users,
  ShoppingCart,
  Settings,
  Activity,
} from 'lucide-react'
import { adminApi, ordersApi } from '@/lib/api'
import { useAuthStore } from '@/store'
import { cn } from '@/lib/utils'
import Skeleton from '@/components/Skeleton'
import { OrderStatusLabels, OrderStatusColors } from '@/types'
import type { AdminOverviewStats, Order, OrderStatus } from '@/types'

const NAV_ITEMS = [
  { label: '仪表盘', path: '/admin', icon: BarChart3 },
  { label: '装备管理', path: '/admin/equipment', icon: Package },
  { label: '库存管理', path: '/admin/inventory', icon: ClipboardCheck },
  { label: '订单管理', path: '/admin/orders', icon: ShoppingCart },
  { label: '团建管理', path: '/admin/team', icon: Users },
  { label: '系统设置', path: '#', icon: Settings },
]

export default function AdminDashboard() {
  const user = useAuthStore((s) => s.user)
  const [stats, setStats] = useState<AdminOverviewStats | null>(null)
  const [recentOrders, setRecentOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const [statsRes, ordersRes] = await Promise.all([
          adminApi.getOverviewStats(),
          ordersApi.getList({ page: 1, pageSize: 5 }),
        ])
        if (statsRes.success) setStats(statsRes.data)
        if (ordersRes.success) setRecentOrders(ordersRes.data)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (!user || user.role !== 'admin') {
    return <Navigate to="/" replace />
  }

  const weeklyTrend = stats?.weeklyTrend ?? []
  const maxRevenue = Math.max(...weeklyTrend.map((d) => d.revenue), 1)

  const statCards = [
    {
      label: '今日营收',
      value: stats?.todayRevenue ?? 0,
      prefix: '¥',
      icon: DollarSign,
      bg: 'bg-warmorange-50',
      iconBg: 'bg-warmorange-100',
      iconColor: 'text-warmorange-600',
    },
    {
      label: '在租数量',
      value: stats?.rentingCount ?? 0,
      prefix: '',
      icon: Package,
      bg: 'bg-forest-50',
      iconBg: 'bg-forest-100',
      iconColor: 'text-forest-600',
    },
    {
      label: '待巡检',
      value: stats?.pendingInspectionCount ?? 0,
      prefix: '',
      icon: ClipboardCheck,
      bg: 'bg-amber-50',
      iconBg: 'bg-amber-100',
      iconColor: 'text-amber-600',
    },
    {
      label: '进行中活动',
      value: stats?.ongoingActivityCount ?? 0,
      prefix: '',
      icon: Activity,
      bg: 'bg-blue-50',
      iconBg: 'bg-blue-100',
      iconColor: 'text-blue-600',
    },
  ]

  const quickActions = [
    { label: '装备管理', path: '/admin/equipment', icon: Package, color: 'from-forest-500 to-forest-600' },
    { label: '库存管理', path: '/admin/inventory', icon: ClipboardCheck, color: 'from-amber-500 to-amber-600' },
    { label: '订单管理', path: '/admin/orders', icon: ShoppingCart, color: 'from-warmorange-500 to-warmorange-600' },
    { label: '团建管理', path: '/admin/team', icon: Mountain, color: 'from-blue-500 to-blue-600' },
  ]

  return (
    <div className="flex min-h-screen">
      <aside className="hidden lg:flex flex-col w-64 bg-white border-r border-earthbrown-100 shadow-card">
        <div className="p-6 border-b border-earthbrown-100">
          <Link to="/admin" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-forest-600 to-forest-700 flex items-center justify-center">
              <Mountain className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-serif font-bold text-earthbrown-800 text-lg leading-tight">野游后台</h1>
              <p className="text-xs text-earthbrown-400">管理控制台</p>
            </div>
          </Link>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = item.path === '/admin'
            return (
              <Link
                key={item.label}
                to={item.path}
                className={cn(
                  'flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all',
                  isActive
                    ? 'bg-forest-50 text-forest-700 shadow-sm'
                    : 'text-earthbrown-600 hover:bg-earthbrown-50 hover:text-earthbrown-800',
                )}
              >
                <Icon className={cn('w-5 h-5', isActive ? 'text-forest-600' : 'text-earthbrown-400')} />
                {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="p-4 border-t border-earthbrown-100">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-9 h-9 rounded-full bg-forest-100 flex items-center justify-center">
              <Users className="w-4 h-4 text-forest-600" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-earthbrown-800 truncate">{user.nickname || '管理员'}</p>
              <p className="text-xs text-earthbrown-400">超级管理员</p>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-lg border-b border-earthbrown-100">
          <div className="flex items-center justify-between px-6 py-4">
            <div>
              <h2 className="font-serif text-xl font-bold text-earthbrown-800">仪表盘</h2>
              <p className="text-sm text-earthbrown-400 mt-0.5">欢迎回来，{user.nickname || '管理员'}</p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                to="/"
                className="text-sm text-earthbrown-500 hover:text-forest-600 transition-colors"
              >
                前往前台
              </Link>
            </div>
          </div>
        </header>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-6">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-2xl p-6 shadow-card">
                    <div className="flex items-center justify-between mb-4">
                      <Skeleton variant="sm" />
                      <Skeleton className="w-10 h-10 rounded-xl" />
                    </div>
                    <Skeleton variant="lg" className="mb-1" />
                  </div>
                ))
              : statCards.map((card) => {
                  const Icon = card.icon
                  return (
                    <div
                      key={card.label}
                      className={cn(
                        'bg-white rounded-2xl p-6 shadow-card hover:shadow-card-hover transition-all',
                      )}
                    >
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-sm font-medium text-earthbrown-500">{card.label}</span>
                        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', card.iconBg)}>
                          <Icon className={cn('w-5 h-5', card.iconColor)} />
                        </div>
                      </div>
                      <div className="flex items-baseline gap-1">
                        {card.prefix && (
                          <span className="text-sm text-earthbrown-400">{card.prefix}</span>
                        )}
                        <span className="text-2xl lg:text-3xl font-bold text-earthbrown-800">
                          {typeof card.value === 'number'
                            ? card.value.toLocaleString()
                            : card.value}
                        </span>
                      </div>
                      {card.label === '今日营收' && stats?.todayOrderCount !== undefined && (
                        <p className="text-xs text-earthbrown-400 mt-1">
                          今日 {stats.todayOrderCount} 笔订单
                        </p>
                      )}
                    </div>
                  )
                })}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 bg-white rounded-2xl p-6 shadow-card">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-forest-600" />
                  <h3 className="font-serif text-lg font-bold text-earthbrown-800">7日趋势</h3>
                </div>
                <span className="text-xs text-earthbrown-400">营收趋势</span>
              </div>
              {loading ? (
                <div className="h-56 flex items-center justify-center">
                  <Skeleton className="w-full h-48" />
                </div>
              ) : weeklyTrend.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-earthbrown-400 text-sm">
                  暂无趋势数据
                </div>
              ) : (
                <div className="flex items-end gap-2 sm:gap-4 h-56">
                  {weeklyTrend.map((item, i) => {
                    const heightPct = Math.max((item.revenue / maxRevenue) * 100, 4)
                    const dateLabel = item.date.slice(5)
                    return (
                      <div
                        key={i}
                        className="flex-1 flex flex-col items-center gap-2 min-w-0"
                      >
                        <span className="text-xs font-medium text-earthbrown-600 truncate w-full text-center">
                          ¥{item.revenue >= 10000 ? `${(item.revenue / 10000).toFixed(1)}w` : item.revenue.toLocaleString()}
                        </span>
                        <div className="w-full flex justify-center" style={{ height: '160px' }}>
                          <div
                            className="w-full max-w-[48px] rounded-t-lg bg-gradient-to-t from-forest-600 to-forest-400 transition-all hover:from-forest-700 hover:to-forest-500"
                            style={{ height: `${heightPct}%`, marginTop: 'auto' }}
                          />
                        </div>
                        <span className="text-xs text-earthbrown-400 truncate">{dateLabel}</span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-card">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-warmorange-500" />
                  <h3 className="font-serif text-lg font-bold text-earthbrown-800">快捷操作</h3>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {quickActions.map((action) => {
                  const Icon = action.icon
                  return (
                    <Link
                      key={action.label}
                      to={action.path}
                      className="group flex flex-col items-center gap-3 p-5 rounded-2xl bg-earthbrown-50 hover:bg-white hover:shadow-card-hover transition-all"
                    >
                      <div
                        className={cn(
                          'w-12 h-12 rounded-xl bg-gradient-to-br flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform',
                          action.color,
                        )}
                      >
                        <Icon className="w-6 h-6 text-white" />
                      </div>
                      <span className="text-sm font-medium text-earthbrown-700 group-hover:text-earthbrown-800">
                        {action.label}
                      </span>
                    </Link>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-card overflow-hidden">
            <div className="flex items-center justify-between p-6 pb-4">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-forest-600" />
                <h3 className="font-serif text-lg font-bold text-earthbrown-800">最近订单</h3>
              </div>
              <Link
                to="/admin/orders"
                className="inline-flex items-center gap-1 text-sm font-medium text-forest-600 hover:text-forest-700 transition-colors"
              >
                查看全部
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            {loading ? (
              <div className="p-6 pt-0 space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-4">
                    <Skeleton className="w-24 h-4" />
                    <Skeleton className="flex-1 h-4" />
                    <Skeleton className="w-20 h-4" />
                    <Skeleton className="w-16 h-4" />
                  </div>
                ))}
              </div>
            ) : recentOrders.length === 0 ? (
              <div className="p-6 pt-0 text-center text-earthbrown-400 text-sm py-12">
                暂无订单
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y border-earthbrown-100 bg-earthbrown-50/50">
                      <th className="text-left py-3 px-6 font-medium text-earthbrown-500">订单号</th>
                      <th className="text-left py-3 px-4 font-medium text-earthbrown-500">金额</th>
                      <th className="text-left py-3 px-4 font-medium text-earthbrown-500">状态</th>
                      <th className="text-left py-3 px-4 font-medium text-earthbrown-500">创建时间</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentOrders.map((order) => (
                      <tr
                        key={order.id}
                        className="border-b border-earthbrown-50 hover:bg-earthbrown-50/30 transition-colors"
                      >
                        <td className="py-3 px-6 font-mono text-earthbrown-700 text-xs">
                          {order.orderNo}
                        </td>
                        <td className="py-3 px-4 font-medium text-earthbrown-800">
                          ¥{order.totalAmount.toLocaleString()}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={cn(
                              'inline-flex px-2.5 py-1 rounded-full text-xs font-medium',
                              OrderStatusColors[order.status as OrderStatus] ??
                                'bg-gray-100 text-gray-600',
                            )}
                          >
                            {OrderStatusLabels[order.status as OrderStatus] ?? order.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-earthbrown-500 text-xs">
                          {new Date(order.createdAt).toLocaleString('zh-CN', {
                            month: '2-digit',
                            day: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
