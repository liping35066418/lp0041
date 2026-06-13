import { useEffect, useState, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  ClipboardList,
  ChevronRight,
  ChevronLeft,
  Package,
  Receipt,
  Clock,
} from 'lucide-react'
import { useAuthStore, useToastStore, useOrderFilterStore } from '@/store'
import { ordersApi } from '@/lib/api'
import type { Order, OrderStatus } from '@/types'
import { OrderStatusLabels, OrderStatusColors } from '@/types'
import { cn } from '@/lib/utils'
import Skeleton from '@/components/Skeleton'
import Empty from '@/components/Empty'

const TAB_FILTERS: Array<{ label: string; value: OrderStatus | 'all' }> = [
  { label: '全部', value: 'all' },
  { label: '待支付', value: 'pending_payment' as OrderStatus },
  { label: '租用中', value: 'renting' as OrderStatus },
  { label: '已完成', value: 'completed' as OrderStatus },
  { label: '已取消', value: 'cancelled' as OrderStatus },
]

const STATUS_BADGE_COLORS: Record<string, string> = {
  pending_payment: 'bg-amber-100 text-amber-800',
  paid: 'bg-blue-100 text-blue-800',
  renting: 'bg-green-100 text-green-800',
  pending_return: 'bg-purple-100 text-purple-800',
  inspecting: 'bg-cyan-100 text-cyan-800',
  compensating: 'bg-red-100 text-red-800',
  completed: 'bg-forest-100 text-forest-800',
  cancelled: 'bg-red-100 text-red-700',
  refunded: 'bg-gray-200 text-gray-600',
}

const PAGE_SIZE = 10

export default function UserOrders() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuthStore()
  const { showToast } = useToastStore()
  const { statusFilter, setStatusFilter, page, setPage } = useOrderFilterStore()

  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    try {
      const params: Record<string, unknown> = { page, pageSize: PAGE_SIZE }
      if (statusFilter !== 'all') {
        params.status = statusFilter
      }
      const res = await ordersApi.getList(params as any)
      setOrders(res.data)
      if (res.pagination) {
        setTotalPages(res.pagination.totalPages)
        setTotal(res.pagination.total)
      }
    } catch (err: any) {
      showToast('error', err.message || '获取订单列表失败')
    } finally {
      setLoading(false)
    }
  }, [page, statusFilter, showToast])

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login', { replace: true })
      return
    }
    fetchOrders()
  }, [isAuthenticated, navigate, fetchOrders])

  if (!isAuthenticated) return null

  const handleTabChange = (value: OrderStatus | 'all') => {
    setStatusFilter(value)
  }

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return
    setPage(newPage)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const getItemSummary = (order: Order) => {
    const names = order.items
      .map((item) => item.equipmentName || item.skuName || '商品')
      .filter(Boolean)
    const unique = [...new Set(names)]
    if (unique.length <= 2) return unique.join('、')
    return `${unique[0]}、${unique[1]} 等${unique.length}件`
  }

  return (
    <div className="container mx-auto py-8 lg:py-12">
      <div className="flex items-center gap-2 text-sm text-earthbrown-500 mb-6">
        <Link to="/" className="hover:text-forest-600 transition-colors">首页</Link>
        <span>/</span>
        <span className="text-earthbrown-700 font-medium">我的订单</span>
      </div>

      <div className="flex items-center gap-3 mb-8">
        <h1 className="font-serif text-3xl lg:text-4xl font-bold text-earthbrown-800">
          我的订单
        </h1>
        {!loading && (
          <span className="text-sm text-earthbrown-500 mt-1">共 {total} 条</span>
        )}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-6 scrollbar-hide">
        {TAB_FILTERS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => handleTabChange(tab.value)}
            className={cn(
              'flex-shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all',
              statusFilter === tab.value
                ? 'bg-forest-600 text-white shadow-lg shadow-forest-600/20'
                : 'bg-white border border-earthbrown-200 text-earthbrown-600 hover:bg-earthbrown-50 hover:border-earthbrown-300',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl shadow-card p-5 lg:p-6">
              <div className="flex items-center justify-between mb-4">
                <Skeleton variant="md" className="w-40" />
                <Skeleton variant="sm" className="w-16" />
              </div>
              <Skeleton variant="text" className="w-3/4 mb-3" />
              <div className="flex items-center justify-between">
                <Skeleton variant="sm" className="w-24" />
                <Skeleton variant="md" className="w-20" />
              </div>
            </div>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="py-24 text-center">
          <div className="w-28 h-28 mx-auto mb-6 rounded-full bg-cream-50 flex items-center justify-center">
            <ClipboardList className="w-12 h-12 text-earthbrown-300" />
          </div>
          <h2 className="text-2xl font-serif font-bold text-earthbrown-800 mb-3">
            暂无订单
          </h2>
          <p className="text-earthbrown-500 mb-8">
            {statusFilter !== 'all'
              ? '该状态下暂无订单，看看其他分类吧'
              : '去装备商城看看，挑选你需要的户外装备吧'}
          </p>
          {statusFilter !== 'all' ? (
            <button
              onClick={() => handleTabChange('all')}
              className="btn-secondary"
            >
              查看全部订单
            </button>
          ) : (
            <Link to="/equipment" className="btn-primary">
              浏览装备
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {orders.map((order) => {
              const badgeColor = STATUS_BADGE_COLORS[order.status] || OrderStatusColors[order.status] || 'bg-gray-100 text-gray-800'
              const statusLabel = OrderStatusLabels[order.status] || order.status

              return (
                <div
                  key={order.id}
                  onClick={() => navigate(`/user/orders/${order.id}`)}
                  className="bg-white rounded-2xl shadow-card hover:shadow-card-hover transition-all p-5 lg:p-6 cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-mono text-earthbrown-500">
                        {order.orderNo}
                      </span>
                      <span className={cn('badge', badgeColor)}>
                        {statusLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-earthbrown-400 group-hover:text-forest-600 transition-colors">
                      <span className="text-sm hidden sm:inline">查看详情</span>
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-sm text-earthbrown-500 mb-3">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{new Date(order.createdAt).toLocaleString('zh-CN')}</span>
                  </div>

                  <div className="flex items-start gap-3 mb-3">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-forest-50 to-cream-100 flex items-center justify-center flex-shrink-0">
                      <Package className="w-5 h-5 text-forest-400" />
                    </div>
                    <span className="text-sm text-earthbrown-700 line-clamp-2 pt-2">
                      {getItemSummary(order)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-earthbrown-100">
                    <div className="flex items-center gap-4 text-xs text-earthbrown-400">
                      {order.paymentSplit && (
                        <>
                          {order.paymentSplit.depositAmount > 0 && (
                            <span className="flex items-center gap-1">
                              <Receipt className="w-3 h-3" />
                              定金 ¥{order.paymentSplit.depositAmount.toFixed(2)}
                            </span>
                          )}
                          {order.paymentSplit.finalAmount > 0 && (
                            <span>尾款 ¥{order.paymentSplit.finalAmount.toFixed(2)}</span>
                          )}
                        </>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="text-sm text-earthbrown-500">合计</span>
                      <span className="text-lg font-bold text-warmorange-600 ml-2">
                        ¥{order.totalAmount.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {order.rentalDepositTotal > 0 && (
                    <div className="mt-2 text-xs text-earthbrown-400 flex items-center gap-1">
                      <Receipt className="w-3 h-3" />
                      装备押金 ¥{order.rentalDepositTotal.toFixed(2)}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-8">
              <button
                onClick={() => handlePageChange(page - 1)}
                disabled={page <= 1}
                className={cn(
                  'p-2 rounded-xl border transition-all',
                  page <= 1
                    ? 'border-earthbrown-100 text-earthbrown-300 cursor-not-allowed'
                    : 'border-earthbrown-200 text-earthbrown-600 hover:bg-earthbrown-50 hover:border-earthbrown-300',
                )}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              {Array.from({ length: totalPages }).map((_, i) => {
                const p = i + 1
                if (
                  totalPages > 7 &&
                  p !== 1 &&
                  p !== totalPages &&
                  Math.abs(p - page) > 1
                ) {
                  if (p === page - 2 || p === page + 2) {
                    return (
                      <span key={p} className="px-2 text-earthbrown-400">
                        ...
                      </span>
                    )
                  }
                  return null
                }
                return (
                  <button
                    key={p}
                    onClick={() => handlePageChange(p)}
                    className={cn(
                      'w-10 h-10 rounded-xl text-sm font-medium transition-all',
                      page === p
                        ? 'bg-forest-600 text-white shadow-lg shadow-forest-600/20'
                        : 'border border-earthbrown-200 text-earthbrown-600 hover:bg-earthbrown-50 hover:border-earthbrown-300',
                    )}
                  >
                    {p}
                  </button>
                )
              })}

              <button
                onClick={() => handlePageChange(page + 1)}
                disabled={page >= totalPages}
                className={cn(
                  'p-2 rounded-xl border transition-all',
                  page >= totalPages
                    ? 'border-earthbrown-100 text-earthbrown-300 cursor-not-allowed'
                    : 'border-earthbrown-200 text-earthbrown-600 hover:bg-earthbrown-50 hover:border-earthbrown-300',
                )}
              >
                <ChevronLeft className="w-5 h-5 rotate-180" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
