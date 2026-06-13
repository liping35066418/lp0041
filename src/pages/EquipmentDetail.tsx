import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  Tent,
  Calendar,
  ShoppingCart,
  ChevronLeft,
  Package,
  Shield,
  Clock,
  Star,
  Plus,
  Minus,
  AlertCircle,
  CheckCircle,
} from 'lucide-react'
import type { Equipment, EquipmentSKUWithStatus, AvailabilityResult, CartItem } from '@/types'
import { equipmentApi } from '@/lib/api'
import { useCartStore, useAuthStore, useToastStore } from '@/store'
import { cn } from '@/lib/utils'
import Skeleton from '@/components/Skeleton'

export default function EquipmentDetail() {
  const { id } = useParams<{ id: string }>()
  const [equipment, setEquipment] = useState<(Equipment & { skus?: EquipmentSKUWithStatus[] }) | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedSku, setSelectedSku] = useState<EquipmentSKUWithStatus | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [availabilityResults, setAvailabilityResults] = useState<AvailabilityResult[] | null>(null)
  const [checkingAvailability, setCheckingAvailability] = useState(false)

  const addItem = useCartStore((s) => s.addItem)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const showToast = useToastStore((s) => s.showToast)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    equipmentApi
      .getDetail(Number(id))
      .then((res) => {
        if (res.success) {
          setEquipment(res.data)
          if (res.data.skus?.length) {
            setSelectedSku(res.data.skus[0])
          }
        }
      })
      .catch(() => showToast('error', '获取装备详情失败'))
      .finally(() => setLoading(false))
  }, [id])

  const calculateDays = (start: string, end: string) => {
    if (!start || !end) return 0
    const s = new Date(start)
    const e = new Date(end)
    const diff = Math.ceil((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24))
    return diff > 0 ? diff : 0
  }

  const handleCheckAvailability = async () => {
    if (!id || !startDate || !endDate) {
      showToast('warning', '请选择起止日期')
      return
    }
    if (new Date(startDate) >= new Date(endDate)) {
      showToast('warning', '结束日期须晚于开始日期')
      return
    }
    setCheckingAvailability(true)
    try {
      const res = await equipmentApi.getAvailability(Number(id), startDate, endDate)
      if (res.success) {
        setAvailabilityResults(res.data.skus)
      }
    } catch {
      showToast('error', '查询可用性失败')
    } finally {
      setCheckingAvailability(false)
    }
  }

  const handleAddToCart = () => {
    if (!selectedSku || !equipment) return
    if (!isAuthenticated) {
      showToast('warning', '请先登录')
      return
    }
    if (!startDate || !endDate) {
      showToast('warning', '请选择租赁日期')
      return
    }
    const days = calculateDays(startDate, endDate)
    if (days <= 0) {
      showToast('warning', '日期范围无效')
      return
    }
    if (availabilityResults) {
      const result = availabilityResults.find((r) => r.skuId === selectedSku.id)
      if (result && !result.available) {
        showToast('error', '所选规格在指定日期不可用')
        return
      }
    }
    const cartItem: CartItem = {
      id: `rental-${selectedSku.id}-${startDate}-${endDate}`,
      type: 'rental',
      skuId: selectedSku.id,
      quantity,
      startDate,
      endDate,
      days,
      unitPrice: selectedSku.dailyPrice * days,
      skuName: selectedSku.specName,
      equipmentName: equipment.name,
      deposit: selectedSku.deposit,
      dailyPrice: selectedSku.dailyPrice,
    }
    addItem(cartItem)
    showToast('success', '已加入购物车')
  }

  const today = new Date().toISOString().split('T')[0]
  const days = calculateDays(startDate, endDate)

  if (loading) {
    return (
      <div className="container mx-auto py-8 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
          <Skeleton variant="card" className="aspect-square rounded-2xl" />
          <div className="space-y-4">
            <Skeleton variant="lg" />
            <Skeleton variant="md" className="w-1/3" />
            <Skeleton variant="text" />
            <Skeleton variant="text" className="w-2/3" />
            <div className="pt-4 space-y-3">
              <Skeleton variant="md" className="w-1/4" />
              <Skeleton variant="card" className="h-20" />
              <Skeleton variant="card" className="h-20" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!equipment) {
    return (
      <div className="container mx-auto py-24 text-center">
        <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-earthbrown-50 flex items-center justify-center">
          <Tent className="w-10 h-10 text-earthbrown-300" />
        </div>
        <h3 className="text-xl font-semibold text-earthbrown-700 mb-2">装备未找到</h3>
        <p className="text-earthbrown-500 mb-6">该装备不存在或已下架</p>
        <Link to="/equipment" className="btn-primary inline-flex">
          返回装备列表
        </Link>
      </div>
    )
  }

  const imageUrl = `https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=${encodeURIComponent(
    'outdoor ' + equipment.name,
  )}&image_size=square_hd`

  const availableSkuResult = availabilityResults?.find((r) => r.skuId === selectedSku?.id)

  return (
    <div className="container mx-auto py-8 lg:py-12 animate-fade-in-up">
      <div className="flex items-center gap-2 text-sm text-earthbrown-500 mb-6">
        <Link to="/" className="hover:text-forest-600 transition-colors">
          首页
        </Link>
        <span>/</span>
        <Link to="/equipment" className="hover:text-forest-600 transition-colors">
          装备商城
        </Link>
        <span>/</span>
        <span className="text-earthbrown-700 font-medium">{equipment.name}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
        {/* Left: Image */}
        <div className="space-y-4">
          <div className="relative aspect-square rounded-2xl overflow-hidden bg-gradient-to-br from-forest-100 to-earthbrown-100 shadow-card">
            <img
              src={imageUrl}
              alt={equipment.name}
              className="w-full h-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none'
                e.currentTarget.parentElement!.querySelector('.fallback')?.classList.remove('hidden')
              }}
            />
            <div className="fallback hidden absolute inset-0 flex items-center justify-center">
              <Tent className="w-24 h-24 text-forest-400/40" />
            </div>
            {equipment.brand && (
              <div className="absolute top-4 left-4">
                <span className="px-3 py-1.5 bg-white/90 backdrop-blur-sm rounded-xl text-sm font-medium text-earthbrown-700 shadow-sm">
                  {equipment.brand}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Info */}
        <div className="space-y-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              {equipment.categoryName && (
                <span className="badge bg-forest-50 text-forest-700">
                  <Package className="w-3 h-3 mr-1" />
                  {equipment.categoryName}
                </span>
              )}
              <div className="flex items-center gap-1 text-warmorange-500">
                <Star className="w-4 h-4 fill-current" />
                <span className="text-sm font-medium">4.8</span>
              </div>
            </div>
            <h1 className="font-serif text-3xl lg:text-4xl font-bold text-earthbrown-800 mb-3">
              {equipment.name}
            </h1>
            {equipment.brand && (
              <p className="text-earthbrown-500 flex items-center gap-1.5 mb-3">
                <Shield className="w-4 h-4" />
                品牌：{equipment.brand}
              </p>
            )}
            {equipment.description && (
              <p className="text-earthbrown-600 leading-relaxed">{equipment.description}</p>
            )}
          </div>

          {/* SKU Selector */}
          {equipment.skus && equipment.skus.length > 0 && (
            <div>
              <h3 className="label-base">选择规格</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {equipment.skus.map((sku) => {
                  const availResult = availabilityResults?.find((r) => r.skuId === sku.id)
                  const isUnavailable = availResult && !availResult.available
                  return (
                    <button
                      key={sku.id}
                      onClick={() => {
                        setSelectedSku(sku)
                        setQuantity(1)
                      }}
                      disabled={isUnavailable}
                      className={cn(
                        'relative text-left p-4 rounded-xl border-2 transition-all',
                        selectedSku?.id === sku.id
                          ? 'border-forest-500 bg-forest-50/50 shadow-card'
                          : 'border-earthbrown-100 bg-white hover:border-earthbrown-200 hover:shadow-card',
                        isUnavailable && 'opacity-50 cursor-not-allowed',
                      )}
                    >
                      {selectedSku?.id === sku.id && (
                        <div className="absolute top-2 right-2">
                          <CheckCircle className="w-5 h-5 text-forest-600" />
                        </div>
                      )}
                      <p className="font-semibold text-earthbrown-800 mb-1 pr-6">{sku.specName}</p>
                      <div className="flex items-baseline gap-1 mb-2">
                        <span className="text-lg font-bold text-warmorange-600">¥{sku.dailyPrice}</span>
                        <span className="text-xs text-earthbrown-500">/天</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-earthbrown-500">
                        <span className="flex items-center gap-1">
                          <Shield className="w-3 h-3" />
                          押金 ¥{sku.deposit}
                        </span>
                        <span className="flex items-center gap-1">
                          <Package className="w-3 h-3" />
                          库存 {sku.totalStock}
                        </span>
                      </div>
                      {isUnavailable && availResult && (
                        <div className="mt-2 pt-2 border-t border-red-100">
                          <p className="text-xs text-red-600 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            所选日期不可用
                          </p>
                          {availResult.conflictDates.length > 0 && (
                            <p className="text-xs text-red-500 mt-1">
                              冲突日期：{availResult.conflictDates.join('、')}
                            </p>
                          )}
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Date Range Picker */}
          <div>
            <h3 className="label-base flex items-center gap-2">
              <Calendar className="w-4 h-4 text-forest-600" />
              选择租赁日期
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-earthbrown-500 mb-1">开始日期</label>
                <input
                  type="date"
                  value={startDate}
                  min={today}
                  onChange={(e) => {
                    setStartDate(e.target.value)
                    setAvailabilityResults(null)
                  }}
                  className="input-base"
                />
              </div>
              <div>
                <label className="block text-xs text-earthbrown-500 mb-1">结束日期</label>
                <input
                  type="date"
                  value={endDate}
                  min={startDate || today}
                  onChange={(e) => {
                    setEndDate(e.target.value)
                    setAvailabilityResults(null)
                  }}
                  className="input-base"
                />
              </div>
            </div>
            {days > 0 && (
              <p className="mt-2 text-sm text-forest-600 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                共 {days} 天
              </p>
            )}
          </div>

          {/* Check Availability */}
          <button
            onClick={handleCheckAvailability}
            disabled={checkingAvailability || !startDate || !endDate}
            className="btn-secondary w-full"
          >
            {checkingAvailability ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-earthbrown-400 border-t-transparent rounded-full animate-spin" />
                查询中...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                查询可用性
              </span>
            )}
          </button>

          {/* Availability Results */}
          {availabilityResults && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-earthbrown-700 flex items-center gap-1.5">
                <CheckCircle className="w-4 h-4 text-forest-600" />
                可用性查询结果
              </h4>
              <div className="space-y-2">
                {availabilityResults.map((result) => (
                  <div
                    key={result.skuId}
                    className={cn(
                      'p-3 rounded-xl border text-sm',
                      result.available
                        ? 'bg-forest-50/50 border-forest-200 text-forest-700'
                        : 'bg-red-50 border-red-200 text-red-700',
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium">
                        {result.specName || `规格 #${result.skuId}`}
                      </span>
                      {result.available ? (
                        <span className="flex items-center gap-1 text-xs">
                          <CheckCircle className="w-3.5 h-3.5" />
                          可租 · 余{result.maxAvailable}件
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-xs font-medium">
                          <AlertCircle className="w-3.5 h-3.5" />
                          不可租
                        </span>
                      )}
                    </div>
                    {!result.available && result.conflictDates.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-red-100">
                        <p className="text-xs text-red-500">
                          冲突日期：
                          {result.conflictDates.map((d) => (
                            <span
                              key={d}
                              className={cn(
                                'inline-block px-1.5 py-0.5 rounded bg-red-100 text-red-600 mx-0.5 text-xs font-medium',
                              )}
                            >
                              {d}
                            </span>
                          ))}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quantity & Price */}
          {selectedSku && (
            <div className="bg-cream-50 rounded-2xl p-5 space-y-4 border border-earthbrown-100">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-earthbrown-700">租赁数量</span>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    className="w-8 h-8 rounded-lg bg-white border border-earthbrown-200 flex items-center justify-center text-earthbrown-600 hover:bg-earthbrown-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-8 text-center font-semibold text-earthbrown-800">{quantity}</span>
                  <button
                    onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                    disabled={quantity >= 10}
                    className="w-8 h-8 rounded-lg bg-white border border-earthbrown-200 flex items-center justify-center text-earthbrown-600 hover:bg-earthbrown-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="border-t border-earthbrown-200 pt-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-earthbrown-500">
                    ¥{selectedSku.dailyPrice} × {days || 0}天 × {quantity}件
                  </span>
                  <span className="text-earthbrown-700 font-medium">
                    ¥{selectedSku.dailyPrice * (days || 0) * quantity}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-earthbrown-500">押金（×{quantity}件）</span>
                  <span className="text-earthbrown-700 font-medium">
                    ¥{selectedSku.deposit * quantity}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-earthbrown-200">
                  <span className="font-semibold text-earthbrown-700">合计租金</span>
                  <span className="text-xl font-bold text-warmorange-600">
                    ¥{selectedSku.dailyPrice * (days || 0) * quantity}
                  </span>
                </div>
              </div>

              <button
                onClick={handleAddToCart}
                disabled={!selectedSku || !startDate || !endDate || days <= 0}
                className="btn-primary w-full text-base py-3"
              >
                <ShoppingCart className="w-5 h-5" />
                加入购物车
              </button>

              {availableSkuResult && !availableSkuResult.available && (
                <p className="text-xs text-red-600 flex items-center gap-1 justify-center">
                  <AlertCircle className="w-3.5 h-3.5" />
                  所选规格在当前日期不可用，请更换规格或日期
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Back button */}
      <div className="mt-8">
        <Link
          to="/equipment"
          className="btn-secondary inline-flex items-center gap-2"
        >
          <ChevronLeft className="w-4 h-4" />
          返回装备列表
        </Link>
      </div>
    </div>
  )
}
