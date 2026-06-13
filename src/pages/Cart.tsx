import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  CreditCard,
  ArrowRight,
  ChevronLeft,
  Package,
} from 'lucide-react'
import { useCartStore, useAuthStore } from '@/store'

export default function Cart() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuthStore()
  const { items, removeItem, updateQuantity, clearCart, getTotalItems } = useCartStore()

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login', { replace: true })
    }
  }, [isAuthenticated, navigate])

  if (!isAuthenticated) return null

  const totalItems = getTotalItems()
  const estimatedTotal = items.reduce(
    (sum, item) => sum + (item.dailyPrice || item.unitPrice || 0) * item.days * item.quantity,
    0,
  )

  if (items.length === 0) {
    return (
      <div className="container mx-auto py-8 lg:py-12">
        <div className="flex items-center gap-2 text-sm text-earthbrown-500 mb-6">
          <Link to="/" className="hover:text-forest-600 transition-colors">首页</Link>
          <span>/</span>
          <span className="text-earthbrown-700 font-medium">购物车</span>
        </div>

        <div className="py-24 text-center">
          <div className="w-28 h-28 mx-auto mb-6 rounded-full bg-cream-50 flex items-center justify-center">
            <ShoppingCart className="w-12 h-12 text-earthbrown-300" />
          </div>
          <h2 className="text-2xl font-serif font-bold text-earthbrown-800 mb-3">购物车是空的</h2>
          <p className="text-earthbrown-500 mb-8">去装备商城看看，挑选你需要的户外装备吧</p>
          <Link to="/equipment" className="btn-primary">
            浏览装备
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-8 lg:py-12">
      <div className="flex items-center gap-2 text-sm text-earthbrown-500 mb-6">
        <Link to="/" className="hover:text-forest-600 transition-colors">首页</Link>
        <span>/</span>
        <span className="text-earthbrown-700 font-medium">购物车</span>
      </div>

      <div className="flex items-center justify-between mb-8">
        <h1 className="font-serif text-3xl lg:text-4xl font-bold text-earthbrown-800">
          购物车
          <span className="text-lg font-normal text-earthbrown-500 ml-2">({totalItems}件商品)</span>
        </h1>
        <button
          onClick={clearCart}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 border border-red-200 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          清空购物车
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
        <div className="flex-1 min-w-0 space-y-4">
          {items.map((item) => {
            const unitPrice = item.dailyPrice || item.unitPrice || 0
            const subtotal = unitPrice * item.days * item.quantity
            const itemName = item.equipmentName || item.activityName || '未知商品'

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl shadow-card hover:shadow-card-hover transition-all p-5 lg:p-6"
              >
                <div className="flex gap-4 lg:gap-6">
                  <div className="w-20 h-20 lg:w-24 lg:h-24 rounded-xl bg-gradient-to-br from-forest-50 to-cream-100 flex items-center justify-center flex-shrink-0">
                    <Package className="w-8 h-8 lg:w-10 lg:h-10 text-forest-400" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div>
                        <h3 className="font-semibold text-earthbrown-800 text-lg line-clamp-1">
                          {itemName}
                        </h3>
                        {item.skuName && (
                          <p className="text-sm text-earthbrown-500 mt-0.5">{item.skuName}</p>
                        )}
                      </div>
                      <button
                        onClick={() => removeItem(item.id)}
                        className="p-2 rounded-lg text-earthbrown-400 hover:text-red-500 hover:bg-red-50 transition-colors flex-shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-earthbrown-500 mb-3">
                      <span className="flex items-center gap-1">
                        <ChevronLeft className="w-3 h-3 rotate-180" />
                        {item.startDate} ~ {item.endDate}
                      </span>
                      <span>{item.days}天</span>
                      {item.deposit != null && (
                        <span className="text-earthbrown-400">押金 ¥{item.deposit}</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="text-warmorange-600">
                        <span className="font-bold text-lg">¥{unitPrice}</span>
                        <span className="text-xs text-earthbrown-500 ml-1">/天</span>
                      </div>

                      <div className="flex items-center gap-4">
                        <span className="font-semibold text-earthbrown-800">
                          ¥{subtotal.toFixed(2)}
                        </span>

                        <div className="flex items-center border border-earthbrown-200 rounded-xl overflow-hidden">
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            className="p-2 hover:bg-earthbrown-50 transition-colors text-earthbrown-600"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-10 text-center text-sm font-medium text-earthbrown-800">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            className="p-2 hover:bg-earthbrown-50 transition-colors text-earthbrown-600"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}

          <Link
            to="/equipment"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-forest-600 hover:text-forest-700 transition-colors mt-2"
          >
            <ChevronLeft className="w-4 h-4" />
            继续选购
          </Link>
        </div>

        <div className="lg:w-80 xl:w-96 flex-shrink-0">
          <div className="bg-white rounded-2xl shadow-card p-6 lg:sticky lg:top-24">
            <h3 className="font-serif text-lg font-bold text-earthbrown-800 mb-5">订单摘要</h3>

            <div className="space-y-3 mb-5">
              <div className="flex justify-between text-sm">
                <span className="text-earthbrown-500">商品数量</span>
                <span className="font-medium text-earthbrown-800">{totalItems} 件</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-earthbrown-500">商品种类</span>
                <span className="font-medium text-earthbrown-800">{items.length} 种</span>
              </div>
              <div className="border-t border-earthbrown-100 pt-3">
                <div className="flex justify-between">
                  <span className="text-earthbrown-600 font-medium">预估总额</span>
                  <span className="text-xl font-bold text-warmorange-600">
                    ¥{estimatedTotal.toFixed(2)}
                  </span>
                </div>
                <p className="text-xs text-earthbrown-400 mt-1">最终价格以结算页为准</p>
              </div>
            </div>

            <Link
              to="/checkout"
              className="btn-warmorange w-full text-center"
            >
              <CreditCard className="w-4 h-4" />
              去结算
            </Link>

            <Link
              to="/equipment"
              className="btn-secondary w-full text-center mt-3"
            >
              继续选购
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
