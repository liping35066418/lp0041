import { useEffect, useState, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  CreditCard,
  Tag,
  AlertCircle,
  CheckCircle,
  ChevronLeft,
  Shield,
  Clock,
  Package,
} from 'lucide-react'
import { useCartStore, useAuthStore, useToastStore } from '@/store'
import { ordersApi } from '@/lib/api'
import type { PreviewResult, CartItem } from '@/types'
import { cn } from '@/lib/utils'
import Skeleton from '@/components/Skeleton'

const DEPOSIT_RATIOS = [
  { value: 0.3, label: '30% 定金', desc: '尾款取货时支付' },
  { value: 0.5, label: '50% 定金', desc: '尾款取货时支付' },
  { value: 1.0, label: '100% 全款', desc: '无需二次支付' },
]

export default function Checkout() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuthStore()
  const { items, toOrderItems, clearCart } = useCartStore()
  const { showToast } = useToastStore()

  const [preview, setPreview] = useState<PreviewResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [couponCode, setCouponCode] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<string | undefined>(undefined)
  const [depositRatio, setDepositRatio] = useState(0.3)

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login', { replace: true })
    }
  }, [isAuthenticated, navigate])

  useEffect(() => {
    if (items.length === 0 && !submitting) {
      navigate('/cart', { replace: true })
    }
  }, [items.length, navigate, submitting])

  const fetchPreview = useCallback(async (coupon?: string, ratio?: number) => {
    const orderItems = toOrderItems()
    if (orderItems.length === 0) return

    setLoading(true)
    try {
      const res = await ordersApi.preview({
        items: orderItems,
        couponCode: coupon,
        depositRatio: ratio,
      })
      setPreview(res.data)
    } catch (err: any) {
      showToast('error', err.message || '获取预览失败')
    } finally {
      setLoading(false)
    }
  }, [toOrderItems, showToast])

  useEffect(() => {
    fetchPreview(appliedCoupon, depositRatio)
  }, [fetchPreview, appliedCoupon, depositRatio])

  if (!isAuthenticated) return null

  if (items.length === 0) return null

  const handleApplyCoupon = () => {
    if (!couponCode.trim()) {
      showToast('warning', '请输入优惠码')
      return
    }
    setAppliedCoupon(couponCode.trim())
  }

  const handleRemoveCoupon = () => {
    setCouponCode('')
    setAppliedCoupon(undefined)
  }

  const handleSubmit = async () => {
    if (!preview) return

    if (!preview.availability.allAvailable) {
      showToast('error', '存在不可用商品，请调整后重试')
      return
    }

    setSubmitting(true)
    try {
      const orderItems = toOrderItems()
      const res = await ordersApi.create({
        items: orderItems,
        couponCode: appliedCoupon,
        depositRatio,
      })
      clearCart()
      showToast('success', '下单成功！')
      navigate(`/user/orders/${res.data.id}`, { replace: true })
    } catch (err: any) {
      showToast('error', err.message || '下单失败')
    } finally {
      setSubmitting(false)
    }
  }

  const pricing = preview?.pricing
  const availability = preview?.availability

  const getItemName = (item: CartItem) =>
    item.equipmentName || item.activityName || '未知商品'

  const findCartItemByBreakdown = (breakdownItem: { item: string }) => {
    return items.find((i) => getItemName(i) === breakdownItem.item)
  }

  return (
    <div className="container mx-auto py-8 lg:py-12">
      <div className="flex items-center gap-2 text-sm text-earthbrown-500 mb-6">
        <Link to="/" className="hover:text-forest-600 transition-colors">首页</Link>
        <span>/</span>
        <Link to="/cart" className="hover:text-forest-600 transition-colors">购物车</Link>
        <span>/</span>
        <span className="text-earthbrown-700 font-medium">确认订单</span>
      </div>

      <div className="flex items-center gap-3 mb-8">
        <button
          onClick={() => navigate('/cart')}
          className="p-2 rounded-xl hover:bg-earthbrown-50 transition-colors text-earthbrown-500"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="font-serif text-3xl lg:text-4xl font-bold text-earthbrown-800">
          确认订单
        </h1>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
        <div className="flex-1 min-w-0 space-y-6">
          <section className="bg-white rounded-2xl shadow-card p-6">
            <h2 className="font-serif text-lg font-bold text-earthbrown-800 mb-4 flex items-center gap-2">
              <Package className="w-5 h-5 text-forest-600" />
              商品明细
            </h2>

            {loading && !preview ? (
              <div className="space-y-4">
                {items.map((_, i) => (
                  <div key={i} className="flex items-center gap-4 p-3">
                    <Skeleton variant="md" className="w-40" />
                    <Skeleton variant="sm" className="w-20" />
                    <Skeleton variant="sm" className="w-16 ml-auto" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-earthbrown-100">
                {pricing?.breakdown.map((b, i) => {
                  const cartItem = findCartItemByBreakdown(b)
                  return (
                    <div key={i} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-earthbrown-800 line-clamp-1">{b.item}</p>
                          <p className="text-xs text-earthbrown-400 mt-0.5">
                            {cartItem?.skuName && <span>{cartItem.skuName} · </span>}
                            {b.days}天 × {b.quantity}件
                          </p>
                        </div>
                        <span className="font-semibold text-earthbrown-800 flex-shrink-0">
                          ¥{b.subtotal.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          <section className="bg-white rounded-2xl shadow-card p-6">
            <h2 className="font-serif text-lg font-bold text-earthbrown-800 mb-4 flex items-center gap-2">
              <Tag className="w-5 h-5 text-warmorange-500" />
              优惠码
            </h2>

            <div className="flex gap-3">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="输入优惠码"
                className="input-base flex-1"
                disabled={!!appliedCoupon}
              />
              {appliedCoupon ? (
                <button
                  onClick={handleRemoveCoupon}
                  className="px-5 py-3 rounded-xl border border-red-200 text-red-600 font-medium text-sm hover:bg-red-50 transition-colors"
                >
                  取消
                </button>
              ) : (
                <button
                  onClick={handleApplyCoupon}
                  disabled={loading}
                  className="btn-secondary"
                >
                  使用
                </button>
              )}
            </div>

            {appliedCoupon && pricing && pricing.couponDiscount > 0 && (
              <div className="mt-3 flex items-center gap-2 text-sm text-forest-600">
                <CheckCircle className="w-4 h-4" />
                优惠码已生效，优惠 ¥{pricing.couponDiscount.toFixed(2)}
              </div>
            )}
            {appliedCoupon && pricing && pricing.couponDiscount === 0 && (
              <div className="mt-3 flex items-center gap-2 text-sm text-earthbrown-400">
                <AlertCircle className="w-4 h-4" />
                优惠码无效或未达到使用条件
              </div>
            )}
          </section>

          <section className="bg-white rounded-2xl shadow-card p-6">
            <h2 className="font-serif text-lg font-bold text-earthbrown-800 mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5 text-forest-600" />
              支付方式
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {DEPOSIT_RATIOS.map((r) => (
                <button
                  key={r.value}
                  onClick={() => setDepositRatio(r.value)}
                  className={cn(
                    'relative p-4 rounded-xl border-2 text-left transition-all',
                    depositRatio === r.value
                      ? 'border-forest-500 bg-forest-50'
                      : 'border-earthbrown-200 bg-white hover:border-earthbrown-300',
                  )}
                >
                  {depositRatio === r.value && (
                    <div className="absolute top-2 right-2">
                      <CheckCircle className="w-5 h-5 text-forest-600" />
                    </div>
                  )}
                  <p className="font-semibold text-earthbrown-800">{r.label}</p>
                  <p className="text-xs text-earthbrown-500 mt-1">{r.desc}</p>
                </button>
              ))}
            </div>
          </section>

          {availability && !availability.allAvailable && (
            <section className="bg-red-50 border border-red-200 rounded-2xl p-6">
              <h2 className="font-semibold text-red-800 mb-3 flex items-center gap-2">
                <AlertCircle className="w-5 h-5" />
                库存冲突
              </h2>
              <div className="space-y-2">
                {availability.details
                  .filter((d) => !d.available)
                  .map((d, i) => {
                    const conflictItem = items.find(
                      (item) =>
                        (d.skuId != null && item.skuId === d.skuId) ||
                        (d.activityId != null && item.activityId === d.activityId),
                    )
                    return (
                      <div key={i} className="text-sm text-red-700">
                        <span className="font-medium">
                          {conflictItem
                            ? getItemName(conflictItem)
                            : `SKU ${d.skuId || d.activityId}`}
                        </span>
                        {' '}在所选日期不可用
                        {d.conflictDates && d.conflictDates.length > 0 && (
                          <span className="text-red-600">
                            {' '}(冲突日期: {d.conflictDates.join(', ')})
                          </span>
                        )}
                        {d.maxAvailable != null && d.maxAvailable > 0 && (
                          <span className="text-red-600">
                            {' '}(最大可租: {d.maxAvailable}件)
                          </span>
                        )}
                      </div>
                    )
                  })}
              </div>
            </section>
          )}

          {availability && availability.allAvailable && (
            <div className="flex items-center gap-2 text-sm text-forest-600 bg-forest-50 border border-forest-200 rounded-xl px-4 py-3">
              <CheckCircle className="w-4 h-4 flex-shrink-0" />
              所有商品库存充足，可以下单
            </div>
          )}
        </div>

        <div className="lg:w-80 xl:w-96 flex-shrink-0">
          <div className="bg-white rounded-2xl shadow-card p-6 lg:sticky lg:top-24">
            <h3 className="font-serif text-lg font-bold text-earthbrown-800 mb-5">价格明细</h3>

            {loading && !preview ? (
              <div className="space-y-4">
                <Skeleton variant="text" />
                <Skeleton variant="text" className="w-4/5" />
                <Skeleton variant="text" className="w-3/5" />
                <Skeleton variant="md" />
                <Skeleton variant="lg" />
              </div>
            ) : pricing ? (
              <>
                <div className="space-y-3 mb-5">
                  <div className="flex justify-between text-sm">
                    <span className="text-earthbrown-500">商品原价</span>
                    <span className="font-medium text-earthbrown-800">¥{pricing.originalTotal.toFixed(2)}</span>
                  </div>
                  {pricing.packageDiscount > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-forest-600">套餐优惠</span>
                      <span className="font-medium text-forest-600">-¥{pricing.packageDiscount.toFixed(2)}</span>
                    </div>
                  )}
                  {pricing.couponDiscount > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-warmorange-600">优惠码折扣</span>
                      <span className="font-medium text-warmorange-600">-¥{pricing.couponDiscount.toFixed(2)}</span>
                    </div>
                  )}
                  {pricing.discounts && pricing.discounts.length > 0 && (
                    pricing.discounts.map((d, i) => (
                      <div key={i} className="flex justify-between text-sm">
                        <span className="text-earthbrown-500">{d.description}</span>
                        <span className="font-medium text-forest-600">-¥{d.amount.toFixed(2)}</span>
                      </div>
                    ))
                  )}
                  <div className="border-t border-earthbrown-100 pt-3">
                    <div className="flex justify-between">
                      <span className="text-earthbrown-600 font-medium">合计</span>
                      <span className="text-xl font-bold text-warmorange-600">
                        ¥{pricing.finalTotal.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-cream-50 rounded-xl p-4 mb-5 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-earthbrown-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      定金 ({(depositRatio * 100).toFixed(0)}%)
                    </span>
                    <span className="font-semibold text-earthbrown-800">
                      ¥{pricing.depositAmount.toFixed(2)}
                    </span>
                  </div>
                  {depositRatio < 1 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-earthbrown-500 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        尾款 ({((1 - depositRatio) * 100).toFixed(0)}%)
                      </span>
                      <span className="font-semibold text-earthbrown-800">
                        ¥{pricing.finalAmount.toFixed(2)}
                      </span>
                    </div>
                  )}
                  {pricing.depositTotal > 0 && (
                    <div className="flex justify-between text-sm border-t border-earthbrown-200 pt-2 mt-2">
                      <span className="text-earthbrown-500 flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5" />
                        装备押金
                      </span>
                      <span className="font-semibold text-earthbrown-800">
                        ¥{pricing.depositTotal.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>

                <button
                  onClick={handleSubmit}
                  disabled={submitting || (availability ? !availability.allAvailable : false)}
                  className={cn(
                    'w-full flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-semibold text-white transition-all',
                    availability && !availability.allAvailable
                      ? 'bg-earthbrown-300 cursor-not-allowed'
                      : 'bg-gradient-to-r from-warmorange-500 to-warmorange-600 shadow-lg shadow-warmorange-500/20 hover:shadow-xl hover:shadow-warmorange-500/30 hover:-translate-y-0.5',
                  )}
                >
                  <CreditCard className="w-5 h-5" />
                  {submitting ? '提交中...' : '提交订单'}
                </button>

                {availability && !availability.allAvailable && (
                  <p className="text-xs text-red-600 text-center mt-2">
                    存在库存冲突，请调整后再提交
                  </p>
                )}

                <Link
                  to="/cart"
                  className="btn-secondary w-full text-center mt-3"
                >
                  返回购物车
                </Link>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
