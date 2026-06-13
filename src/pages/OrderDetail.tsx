import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Package,
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  AlertTriangle,
  CreditCard,
  FileText,
  ChevronRight,
} from 'lucide-react'
import { ordersApi } from '@/lib/api'
import type { Order, Compensation, RentalPeriod, EquipmentSKUWithStatus } from '@/types'
import { OrderStatus } from '@/types'
import { OrderStatusLabels, OrderStatusColors, DamageLevelLabels } from '@/types'
import { useToastStore } from '@/store'
import { cn } from '@/lib/utils'
import Skeleton from '@/components/Skeleton'

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { showToast } = useToastStore()

  const [order, setOrder] = useState<Order | null>(null)
  const [rentalPeriods, setRentalPeriods] = useState<RentalPeriod[]>([])
  const [compensations, setCompensations] = useState<Compensation[]>([])
  const [equipmentMap, setEquipmentMap] = useState<Map<number, EquipmentSKUWithStatus>>(new Map())
  const [loading, setLoading] = useState(true)

  const fetchOrder = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const res = await ordersApi.getDetail(id)
      if (res.success) {
        setOrder(res.data.order)
        setRentalPeriods(res.data.rentalPeriods)
        setCompensations(res.data.compensations as unknown as Compensation[])
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : '获取订单失败')
    } finally {
      setLoading(false)
    }
  }, [id, showToast])

  useEffect(() => {
    fetchOrder()
  }, [fetchOrder])

  if (loading) {
    return (
      <div className="container mx-auto py-8">
        <div className="flex items-center gap-4 mb-8">
          <Skeleton className="h-10 w-10 rounded-full" />
          <Skeleton className="h-6 w-32" />
        </div>
        <div className="space-y-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl p-6">
              <Skeleton className="h-6 w-40 mb-4" />
              {Array.from({ length: 4 }).map((_, j) => (
                <div key={j} className="flex gap-4 mb-3">
                  <Skeleton className="h-8 flex-1" />
                  <Skeleton className="h-8 w-32" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="container mx-auto py-20 text-center">
        <Package className="w-16 h-16 mx-auto mb-4 text-earthbrown-300" />
        <h2 className="text-xl font-bold text-earthbrown-800 mb-2">订单不存在</h2>
        <p className="text-earthbrown-500 mb-6">未找到指定的订单信息</p>
        <button onClick={() => navigate('/user/orders')} className="btn-primary">
          返回订单列表
        </button>
      </div>
    )
  }

  const statusColor = OrderStatusColors[order.status as OrderStatus] || 'bg-gray-100 text-gray-800'
  const statusLabel = OrderStatusLabels[order.status as OrderStatus] || order.status

  const isReturned = order.status === 'pending_return' || order.status === 'inspecting' || order.status === 'compensating' || order.status === 'completed'

  const handleReturn = async () => {
    try {
      const res = await ordersApi.processReturn(id!)
      if (res.success) {
        showToast('success', '归还申请已提交')
        fetchOrder()
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : '提交失败')
    }
  }

  return (
    <div className="container mx-auto py-8">
      <div className="flex items-center gap-4 mb-8">
        <button
          onClick={() => navigate('/user/orders')}
          className="p-2 rounded-xl hover:bg-earthbrown-50 transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-earthbrown-600" />
        </button>
        <div>
          <h1 className="font-serif text-2xl font-bold text-earthbrown-800">订单详情</h1>
          <p className="text-earthbrown-500 text-sm">订单号：{order.orderNo}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-card p-6 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className={cn('px-4 py-2 rounded-xl font-semibold', statusColor)}>
              {statusLabel}
            </span>
            {order.status === OrderStatus.RENTING && (
              <button onClick={handleReturn} className="btn-warmorange text-sm">
                <Clock className="w-4 h-4 mr-1" />
                申请归还
              </button>
            )}
          </div>
          <div className="text-right">
            <p className="text-sm text-earthbrown-500">下单时间</p>
            <p className="font-medium text-earthbrown-800">{order.createdAt.split('T')[0]}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl shadow-card p-6">
            <h2 className="font-semibold text-earthbrown-800 mb-4 flex items-center gap-2">
              <Package className="w-5 h-5 text-forest-600" />
              订单商品
            </h2>
            <div className="space-y-4">
              {order.items.map((item, idx) => (
                <div key={idx} className="flex gap-4 p-4 bg-cream-50 rounded-xl">
                  <div className="w-20 h-20 bg-gradient-to-br from-forest-100 to-earthbrown-100 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Package className="w-8 h-8 text-forest-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-earthbrown-800 truncate">
                      {item.equipmentName || item.skuName || `商品 #${item.skuId || item.activityId}`}
                    </h3>
                    <div className="flex items-center gap-4 mt-1 text-sm text-earthbrown-500">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {item.startDate} ~ {item.endDate}
                      </span>
                      <span>{item.days}天</span>
                      <span>×{item.quantity}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-warmorange-600">¥{item.subtotal.toFixed(2)}</p>
                    <p className="text-xs text-earthbrown-500">¥{item.unitPrice}/天</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {rentalPeriods.length > 0 && (
            <div className="bg-white rounded-2xl shadow-card p-6">
              <h2 className="font-semibold text-earthbrown-800 mb-4 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-forest-600" />
                租用时段
              </h2>
              <div className="space-y-3">
                {rentalPeriods.map((period) => (
                  <div key={period.id} className="flex items-center justify-between py-3 border-b border-earthbrown-100 last:border-0">
                    <div>
                      <p className="font-medium text-earthbrown-800">
                        商品 #{period.skuId}
                      </p>
                      <p className="text-sm text-earthbrown-500">
                        {period.startDate} ~ {period.endDate} · {period.quantity}件
                      </p>
                    </div>
                    <span className={cn('px-3 py-1 rounded-lg text-sm', period.status === 'active' ? 'bg-forest-100 text-forest-700' : 'bg-gray-100 text-gray-600')}>
                      {period.status === 'active' ? '租用中' : '已归还'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {compensations.length > 0 && (
            <div className="bg-white rounded-2xl shadow-card p-6 border-l-4 border-red-500">
              <h2 className="font-semibold text-earthbrown-800 mb-4 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-500" />
                赔付记录
              </h2>
              <div className="space-y-3">
                {compensations.map((comp) => (
                  <div key={comp.id} className="flex items-center justify-between py-3 border-b border-earthbrown-100 last:border-0">
                    <div>
                      <p className="font-medium text-earthbrown-800">
                        商品 #{comp.skuId}
                      </p>
                      <p className="text-sm text-earthbrown-500">
                        {DamageLevelLabels[comp.damageLevel]} · {comp.description || '无描述'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-red-600">-¥{comp.amount.toFixed(2)}</p>
                      <p className="text-xs text-earthbrown-500">{comp.createdAt.split('T')[0]}</p>
                    </div>
                  </div>
                ))}
                <div className="pt-3 border-t border-earthbrown-200">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-earthbrown-700">赔付总计</span>
                    <span className="text-lg font-bold text-red-600">-¥{order.compensationAmount.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-2xl shadow-card p-6">
            <h2 className="font-semibold text-earthbrown-800 mb-4 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-forest-600" />
              费用明细
            </h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-earthbrown-600">商品金额</span>
                <span>¥{order.totalAmount.toFixed(2)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex items-center justify-between text-green-600">
                  <span>优惠减免</span>
                  <span>-¥{order.discountAmount.toFixed(2)}</span>
                </div>
              )}
              {order.rentalDepositTotal > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-earthbrown-600">装备押金</span>
                  <span>¥{order.rentalDepositTotal.toFixed(2)}</span>
                </div>
              )}
              {order.overdueFee && order.overdueFee > 0 && (
                <div className="flex items-center justify-between text-red-600">
                  <span>逾期费用</span>
                  <span>+¥{order.overdueFee.toFixed(2)}</span>
                </div>
              )}
              {order.compensationAmount > 0 && (
                <div className="flex items-center justify-between text-red-600">
                  <span>赔付金额</span>
                  <span>-¥{order.compensationAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="pt-3 border-t border-earthbrown-200">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-earthbrown-800">应付金额</span>
                  <span className="text-xl font-bold text-warmorange-600">¥{(order.totalAmount + (order.overdueFee || 0)).toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-card p-6">
            <h2 className="font-semibold text-earthbrown-800 mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-forest-600" />
              支付方式
            </h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between py-2">
                <span className="text-earthbrown-600">定金支付</span>
                <div className="flex items-center gap-2">
                  <span>¥{order.paymentSplit.depositAmount.toFixed(2)}</span>
                  {order.paymentSplit.depositPaid ? (
                    <CheckCircle2 className="w-5 h-5 text-green-500" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-amber-500" />
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-earthbrown-600">尾款支付</span>
                <div className="flex items-center gap-2">
                  <span>¥{order.paymentSplit.finalAmount.toFixed(2)}</span>
                  {order.paymentSplit.finalPaid ? (
                    <CheckCircle2 className="w-5 h-5 text-green-500" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-amber-500" />
                  )}
                </div>
              </div>
            </div>
          </div>

          {order.discounts && order.discounts.length > 0 && (
            <div className="bg-gradient-to-br from-green-50 to-forest-50 rounded-2xl p-6 border border-green-100">
              <h2 className="font-semibold text-forest-800 mb-3 flex items-center gap-2">
                <Users className="w-5 h-5" />
                优惠详情
              </h2>
              <div className="space-y-2">
                {order.discounts.map((discount, idx) => (
                  <div key={idx} className="flex items-center justify-between text-sm">
                    <span className="text-forest-700">{discount.description}</span>
                    <span className="font-semibold text-green-600">-¥{discount.amount.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {!isReturned && order.status !== OrderStatus.COMPLETED && order.status !== OrderStatus.CANCELLED && order.status !== OrderStatus.REFUNDED && (
        <div className="mt-8 bg-amber-50 border border-amber-200 rounded-2xl p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-amber-800">温馨提示</p>
              <p className="text-sm text-amber-700 mt-1">
                如需修改订单或申请取消，请联系客服。租用期间请妥善保管装备，如有损坏将按规定进行赔付。
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}