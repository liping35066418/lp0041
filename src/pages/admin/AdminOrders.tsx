import { useState, useEffect, useCallback } from 'react'
import {
  Search,
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle,
  FileText,
  Filter,
  ChevronLeft,
  ChevronRight,
  X,
  ChevronDown,
  Package,
  CreditCard,
} from 'lucide-react'
import { ordersApi } from '@/lib/api'
import type { Order, Compensation, RentalPeriod } from '@/types'
import { OrderStatus, DamageLevel } from '@/types'
import { OrderStatusLabels, OrderStatusColors, DamageLevelLabels } from '@/types'
import { useAuthStore, useToastStore } from '@/store'
import { cn } from '@/lib/utils'
import Skeleton from '@/components/Skeleton'

type StatusFilter = 'all' | 'pending_payment' | 'paid' | 'renting' | 'pending_return' | 'inspecting' | 'compensating' | 'completed' | 'cancelled' | 'refunded'

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: '全部状态' },
  { value: 'pending_payment', label: '待支付' },
  { value: 'paid', label: '已支付' },
  { value: 'renting', label: '租用中' },
  { value: 'pending_return', label: '待归还' },
  { value: 'inspecting', label: '巡检中' },
  { value: 'compensating', label: '赔付中' },
  { value: 'completed', label: '已完成' },
]

interface CompensationForm {
  skuId: number
  damageLevel: DamageLevel
  description: string
}

export default function AdminOrders() {
  const { user } = useAuthStore()
  const { showToast } = useToastStore()

  const [orders, setOrders] = useState<Order[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)

  const [page, setPage] = useState(1)
  const [pageSize] = useState(10)
  const [keyword, setKeyword] = useState('')
  const [keywordInput, setKeywordInput] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [showDetail, setShowDetail] = useState(false)
  const [rentalPeriods, setRentalPeriods] = useState<RentalPeriod[]>([])
  const [compensations, setCompensations] = useState<Compensation[]>([])

  const [showCompensation, setShowCompensation] = useState(false)
  const [compensationItems, setCompensationItems] = useState<CompensationForm[]>([])
  const [compensationSubmitting, setCompensationSubmitting] = useState(false)

  const fetchOrders = useCallback(() => {
    setLoading(true)
    ordersApi.getList({ status: statusFilter === 'all' ? undefined : statusFilter as unknown as OrderStatus, page, pageSize }).then((res) => {
      if (res.success) {
        setOrders(res.data)
        setTotal(res.pagination?.total || 0)
      }
    }).finally(() => setLoading(false))
  }, [page, pageSize, statusFilter])

  useEffect(() => {
    fetchOrders()
  }, [fetchOrders])

  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  if (user?.role !== 'admin') {
    return (
      <div className="container mx-auto py-20 text-center">
        <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-red-50 flex items-center justify-center">
          <AlertTriangle className="w-10 h-10 text-red-400" />
        </div>
        <h2 className="text-xl font-bold text-earthbrown-800 mb-2">权限不足</h2>
        <p className="text-earthbrown-500">仅管理员可访问此页面</p>
      </div>
    )
  }

  const handleSearch = () => {
    setKeyword(keywordInput)
    setPage(1)
  }

  const openDetail = async (order: Order) => {
    setSelectedOrder(order)
    const res = await ordersApi.getDetail(order.id)
    if (res.success) {
      setRentalPeriods(res.data.rentalPeriods)
      setCompensations(res.data.compensations as unknown as Compensation[])
    }
    setShowDetail(true)
  }

  const handleStatusChange = async (orderId: string, fromStatus: OrderStatus, toStatus: OrderStatus) => {
    try {
      const res = await ordersApi.updateStatus(orderId, fromStatus, toStatus)
      if (res.success) {
        showToast('success', '订单状态已更新')
        fetchOrders()
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : '更新失败')
    }
  }

  const handleReturn = async (orderId: string) => {
    try {
      const res = await ordersApi.processReturn(orderId)
      if (res.success) {
        showToast('success', '归还申请已提交')
        fetchOrders()
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : '提交失败')
    }
  }

  const openCompensation = (order: Order) => {
    setSelectedOrder(order)
    setCompensationItems([{ skuId: 0, damageLevel: DamageLevel.NONE, description: '' }])
    setShowCompensation(true)
  }

  const handleCompensationSubmit = async () => {
    if (!selectedOrder) return
    const validItems = compensationItems.filter((item) => item.skuId > 0 && item.damageLevel !== DamageLevel.NONE)
    if (validItems.length === 0) {
      showToast('warning', '请添加赔付项目')
      return
    }
    setCompensationSubmitting(true)
    try {
      const res = await ordersApi.processCompensation(selectedOrder.id, validItems)
      if (res.success) {
        showToast('success', '赔付处理完成')
        setShowCompensation(false)
        fetchOrders()
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : '处理失败')
    } finally {
      setCompensationSubmitting(false)
    }
  }

  const addCompensationItem = () => {
    setCompensationItems([...compensationItems, { skuId: 0, damageLevel: DamageLevel.NONE, description: '' }])
  }

  const removeCompensationItem = (idx: number) => {
    if (compensationItems.length > 1) {
      setCompensationItems(compensationItems.filter((_, i) => i !== idx))
    }
  }

  const updateCompensationItem = (idx: number, field: keyof CompensationForm, value: number | string) => {
    setCompensationItems(compensationItems.map((item, i) => i === idx ? { ...item, [field]: value } : item))
  }

  const filteredOrders = orders.filter((order) => {
    if (!keyword) return true
    return order.orderNo.toLowerCase().includes(keyword.toLowerCase()) ||
      order.id.toLowerCase().includes(keyword.toLowerCase())
  })

  return (
    <div className="container mx-auto py-8">
      <div className="mb-8">
        <h1 className="font-serif text-3xl lg:text-4xl font-bold text-earthbrown-800 mb-2">
          订单管理
        </h1>
        <p className="text-earthbrown-500">订单列表、状态管理与赔付处理</p>
      </div>

      <div className="bg-white rounded-2xl shadow-card p-5 mb-6">
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earthbrown-400" />
            <input
              type="text"
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="搜索订单号..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-cream-50 border border-earthbrown-100 text-sm focus:ring-2 focus:ring-forest-500/30 focus:border-forest-400 outline-none"
            />
          </div>
          <div className="flex items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as StatusFilter)
                setPage(1)
              }}
              className="px-4 py-2.5 rounded-xl bg-cream-50 border border-earthbrown-100 text-sm text-earthbrown-700 focus:ring-2 focus:ring-forest-500/30 outline-none"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <button onClick={handleSearch} className="btn-secondary text-sm">
              <Filter className="w-4 h-4" />
              筛选
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex gap-4">
                  <Skeleton className="h-10 w-24" />
                  <Skeleton className="h-10 flex-1" />
                  <Skeleton className="h-10 w-28" />
                  <Skeleton className="h-10 w-24" />
                  <Skeleton className="h-10 w-32" />
                </div>
              ))}
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="py-20 text-center">
              <Package className="w-12 h-12 mx-auto mb-4 text-earthbrown-300" />
              <p className="text-earthbrown-500">暂无订单数据</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-earthbrown-50/60 border-b border-earthbrown-100">
                  <th className="text-left px-5 py-3.5 font-semibold text-earthbrown-700">订单号</th>
                  <th className="text-left px-5 py-3.5 font-semibold text-earthbrown-700">用户</th>
                  <th className="text-right px-5 py-3.5 font-semibold text-earthbrown-700">金额</th>
                  <th className="text-center px-5 py-3.5 font-semibold text-earthbrown-700">状态</th>
                  <th className="text-center px-5 py-3.5 font-semibold text-earthbrown-700">操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="border-b border-earthbrown-50 hover:bg-cream-50/50 transition-colors">
                    <td className="px-5 py-4">
                      <span className="font-mono text-earthbrown-700">{order.orderNo}</span>
                      <p className="text-xs text-earthbrown-500 mt-0.5">{order.createdAt.split('T')[0]}</p>
                    </td>
                    <td className="px-5 py-4">
                      <span className="font-medium text-earthbrown-800">用户 #{order.userId}</span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <span className="font-semibold text-warmorange-600">¥{order.totalAmount.toFixed(2)}</span>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <span className={cn('badge', OrderStatusColors[order.status])}>
                        {OrderStatusLabels[order.status]}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => openDetail(order)}
                          className="p-2 rounded-lg text-earthbrown-500 hover:text-forest-600 hover:bg-forest-50 transition-colors"
                          title="详情"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                        {order.status === 'renting' && (
                          <button
                            onClick={() => handleReturn(order.id)}
                            className="p-2 rounded-lg text-earthbrown-500 hover:text-warmorange-600 hover:bg-warmorange-50 transition-colors"
                            title="归还"
                          >
                            <Clock className="w-4 h-4" />
                          </button>
                        )}
                        {order.status === 'inspecting' && (
                          <button
                            onClick={() => openCompensation(order)}
                            className="p-2 rounded-lg text-earthbrown-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                            title="赔付"
                          >
                            <AlertTriangle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-4 border-t border-earthbrown-100">
            <p className="text-sm text-earthbrown-500">
              共 <span className="font-semibold text-earthbrown-700">{total}</span> 条
            </p>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="p-2 rounded-xl bg-white border border-earthbrown-200 text-earthbrown-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-earthbrown-50 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => {
                const p = page > Math.ceil(totalPages / 2) && totalPages > 5
                  ? totalPages - 4 + i
                  : i + 1
                return (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={cn(
                      'w-9 h-9 rounded-xl text-sm font-medium transition-all',
                      page === p
                        ? 'bg-forest-600 text-white'
                        : 'bg-white border border-earthbrown-200 text-earthbrown-600 hover:bg-earthbrown-50',
                    )}
                  >
                    {p}
                  </button>
                )
              })}
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="p-2 rounded-xl bg-white border border-earthbrown-200 text-earthbrown-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-earthbrown-50 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {showDetail && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowDetail(false)} />
          <div className="relative bg-white rounded-2xl shadow-card-hover w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white rounded-t-2xl z-10 px-6 py-5 border-b border-earthbrown-100 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-earthbrown-800">订单详情</h2>
                <p className="text-sm text-earthbrown-500">{selectedOrder.orderNo}</p>
              </div>
              <button onClick={() => setShowDetail(false)} className="p-1.5 rounded-lg hover:bg-earthbrown-50">
                <X className="w-5 h-5 text-earthbrown-500" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className={cn('px-4 py-2 rounded-xl font-semibold', OrderStatusColors[selectedOrder.status])}>
                    {OrderStatusLabels[selectedOrder.status]}
                  </span>
                  {selectedOrder.status === 'renting' && (
                    <button
                      onClick={() => handleReturn(selectedOrder.id)}
                      className="btn-warmorange text-sm"
                    >
                      <Clock className="w-4 h-4 mr-1" />
                      确认归还
                    </button>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-sm text-earthbrown-500">下单时间</p>
                  <p className="font-medium text-earthbrown-800">{selectedOrder.createdAt}</p>
                </div>
              </div>

              <div className="bg-cream-50 rounded-xl p-4">
                <h3 className="font-semibold text-earthbrown-800 mb-4 flex items-center gap-2">
                  <Package className="w-5 h-5 text-forest-600" />
                  订单商品
                </h3>
                <div className="space-y-3">
                  {selectedOrder.items.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between py-2 border-b border-earthbrown-100 last:border-0">
                      <div>
                        <p className="font-medium text-earthbrown-800">
                          {item.equipmentName || item.skuName || `商品 #${item.skuId}`}
                        </p>
                        <p className="text-sm text-earthbrown-500">
                          {item.startDate} ~ {item.endDate} · {item.days}天 · ×{item.quantity}
                        </p>
                      </div>
                      <span className="font-semibold text-warmorange-600">¥{item.subtotal.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-forest-50 rounded-xl p-4">
                <h3 className="font-semibold text-forest-800 mb-4 flex items-center gap-2">
                  <CreditCard className="w-5 h-5" />
                  费用明细
                </h3>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-earthbrown-600">商品金额</span>
                    <span>¥{selectedOrder.totalAmount.toFixed(2)}</span>
                  </div>
                  {selectedOrder.discountAmount > 0 && (
                    <div className="flex justify-between text-green-600">
                      <span>优惠减免</span>
                      <span>-¥{selectedOrder.discountAmount.toFixed(2)}</span>
                    </div>
                  )}
                  {selectedOrder.rentalDepositTotal > 0 && (
                    <div className="flex justify-between">
                      <span className="text-earthbrown-600">装备押金</span>
                      <span>¥{selectedOrder.rentalDepositTotal.toFixed(2)}</span>
                    </div>
                  )}
                  {selectedOrder.overdueFee && selectedOrder.overdueFee > 0 && (
                    <div className="flex justify-between text-red-600">
                      <span>逾期费用</span>
                      <span>+¥{selectedOrder.overdueFee.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-forest-200 flex justify-between">
                    <span className="font-semibold text-earthbrown-800">应付金额</span>
                    <span className="text-xl font-bold text-warmorange-600">
                      ¥{(selectedOrder.totalAmount + (selectedOrder.overdueFee || 0)).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {rentalPeriods.length > 0 && (
                <div className="bg-blue-50 rounded-xl p-4">
                  <h3 className="font-semibold text-blue-800 mb-4 flex items-center gap-2">
                    <Calendar className="w-5 h-5" />
                    租用时段
                  </h3>
                  <div className="space-y-2">
                    {rentalPeriods.map((period) => (
                      <div key={period.id} className="flex items-center justify-between py-2">
                        <div>
                          <p className="font-medium text-earthbrown-800">SKU #{period.skuId}</p>
                          <p className="text-sm text-earthbrown-500">
                            {period.startDate} ~ {period.endDate} · {period.quantity}件
                          </p>
                        </div>
                        <span className={cn(
                          'px-3 py-1 rounded-lg text-sm',
                          period.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600',
                        )}>
                          {period.status === 'active' ? '租用中' : '已归还'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {compensations.length > 0 && (
                <div className="bg-red-50 rounded-xl p-4 border-l-4 border-red-500">
                  <h3 className="font-semibold text-red-800 mb-4 flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5" />
                    赔付记录
                  </h3>
                  <div className="space-y-2">
                    {compensations.map((comp) => (
                      <div key={comp.id} className="flex items-center justify-between py-2">
                        <div>
                          <p className="font-medium text-earthbrown-800">SKU #{comp.skuId}</p>
                          <p className="text-sm text-earthbrown-500">
                            {DamageLevelLabels[comp.damageLevel]} · {comp.description || '无描述'}
                          </p>
                        </div>
                        <span className="font-bold text-red-600">-¥{comp.amount.toFixed(2)}</span>
                      </div>
                    ))}
                    <div className="pt-2 border-t border-red-200 flex justify-between">
                      <span className="font-semibold text-earthbrown-700">赔付总计</span>
                      <span className="text-lg font-bold text-red-600">-¥{selectedOrder.compensationAmount.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              )}

              {selectedOrder.status === 'inspecting' && (
                <button
                  onClick={() => openCompensation(selectedOrder)}
                  className="w-full btn-warmorange"
                >
                  <AlertTriangle className="w-4 h-4 mr-2" />
                  处理赔付
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showCompensation && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowCompensation(false)} />
          <div className="relative bg-white rounded-2xl shadow-card-hover w-full max-w-lg">
            <div className="px-6 py-5 border-b border-earthbrown-100 flex items-center justify-between">
              <h2 className="text-lg font-bold text-earthbrown-800">赔付处理</h2>
              <button onClick={() => setShowCompensation(false)} className="p-1.5 rounded-lg hover:bg-earthbrown-50">
                <X className="w-5 h-5 text-earthbrown-500" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-5">
              <div className="bg-red-50 rounded-xl p-4">
                <p className="text-sm text-red-700">
                  订单: <span className="font-semibold">{selectedOrder.orderNo}</span>
                </p>
                <p className="text-sm text-red-700 mt-1">
                  当前状态: <span className="font-semibold">{OrderStatusLabels[selectedOrder.status]}</span>
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="label-base mb-0">赔付项目</label>
                  <button onClick={addCompensationItem} className="text-sm text-forest-600 hover:text-forest-700 font-medium flex items-center gap-1">
                    <ChevronDown className="w-3.5 h-3.5" />
                    添加项目
                  </button>
                </div>
                <div className="space-y-3">
                  {compensationItems.map((item, idx) => (
                    <div key={idx} className="bg-cream-50 rounded-xl p-4 border border-earthbrown-100">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-earthbrown-500">项目 #{idx + 1}</span>
                        {compensationItems.length > 1 && (
                          <button
                            onClick={() => removeCompensationItem(idx)}
                            className="p-1 rounded hover:bg-red-50 text-earthbrown-400 hover:text-red-500 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-earthbrown-600 mb-1">SKU ID</label>
                          <input
                            type="number"
                            value={item.skuId}
                            onChange={(e) => updateCompensationItem(idx, 'skuId', Number(e.target.value))}
                            className="input-base text-sm py-2"
                            min={0}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-earthbrown-600 mb-1">损坏等级</label>
                          <select
                            value={item.damageLevel}
                            onChange={(e) => updateCompensationItem(idx, 'damageLevel', e.target.value)}
                            className="input-base text-sm py-2"
                          >
                            {Object.entries(DamageLevelLabels).map(([key, label]) => (
                              <option key={key} value={key}>{label}</option>
                            ))}
                          </select>
                        </div>
                        <div className="col-span-2">
                          <label className="block text-xs font-medium text-earthbrown-600 mb-1">描述</label>
                          <input
                            type="text"
                            value={item.description}
                            onChange={(e) => updateCompensationItem(idx, 'description', e.target.value)}
                            className="input-base text-sm py-2 w-full"
                            placeholder="损坏描述..."
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-earthbrown-100 flex justify-end gap-3">
              <button onClick={() => setShowCompensation(false)} className="btn-secondary text-sm">
                取消
              </button>
              <button onClick={handleCompensationSubmit} disabled={compensationSubmitting} className="btn-warmorange text-sm">
                {compensationSubmitting ? '处理中...' : '确认赔付'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}