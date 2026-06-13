import { Link } from 'react-router-dom'
import { Tent, MapPin, Star, ShoppingCart, CalendarDays } from 'lucide-react'
import type { Equipment, EquipmentSKUWithStatus } from '@/types'
import { cn } from '@/lib/utils'

interface Props {
  equipment: Equipment & { skus?: EquipmentSKUWithStatus[] }
  className?: string
}

export default function EquipmentCard({ equipment, className }: Props) {
  const minSku = equipment.skus?.reduce(
    (min, s) => (s.dailyPrice < min.dailyPrice ? s : min),
    equipment.skus?.[0] ?? { dailyPrice: 0, totalStock: 0 } as EquipmentSKUWithStatus,
  )

  const minPrice = minSku?.dailyPrice ?? 0
  const totalStock = equipment.skus?.reduce((sum, s) => sum + (s.totalStock ?? 0), 0) ?? 0
  const lowStock = totalStock < 10

  const imageUrl = `https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=${encodeURIComponent(
    `outdoor camping ${equipment.name || 'equipment'} professional product photo, nature background, high quality`,
  )}&image_size=square_hd`

  return (
    <Link
      to={`/equipment/${equipment.id}`}
      className={cn(
        'group relative bg-white rounded-2xl overflow-hidden shadow-card hover:shadow-card-hover transition-all duration-300 hover:-translate-y-1.5',
        className,
      )}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-forest-100 to-earthbrown-100">
        <img
          src={imageUrl}
          alt={equipment.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
          onError={(e) => {
            e.currentTarget.style.display = 'none'
            e.currentTarget.parentElement!.querySelector('.fallback')?.classList.remove('hidden')
          }}
        />
        <div className="fallback hidden absolute inset-0 flex items-center justify-center">
          <Tent className="w-16 h-16 text-forest-400/40" />
        </div>

        <div className="absolute top-3 left-3 flex flex-col gap-2">
          {equipment.brand && (
            <span className="px-2.5 py-1 bg-white/90 backdrop-blur-sm rounded-lg text-xs font-medium text-earthbrown-700 shadow-sm">
              {equipment.brand}
            </span>
          )}
        </div>

        <div className="absolute top-3 right-3">
          {lowStock && totalStock > 0 ? (
            <span className="px-2.5 py-1 bg-warmorange-500 text-white text-xs font-bold rounded-lg shadow-lg shadow-warmorange-500/30 animate-pulse-soft">
              仅剩{totalStock}件
            </span>
          ) : totalStock === 0 ? (
            <span className="px-2.5 py-1 bg-gray-500 text-white text-xs font-bold rounded-lg shadow-lg">
              暂时缺货
            </span>
          ) : null}
        </div>

        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/40 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="font-semibold text-earthbrown-800 line-clamp-1 group-hover:text-forest-700 transition-colors">
            {equipment.name}
          </h3>
          <div className="flex items-center gap-1 text-warmorange-500 flex-shrink-0">
            <Star className="w-3.5 h-3.5 fill-current" />
            <span className="text-xs font-medium">4.8</span>
          </div>
        </div>

        {equipment.categoryName && (
          <p className="text-xs text-earthbrown-500 mb-3 flex items-center gap-1">
            <MapPin className="w-3 h-3" />
            {equipment.categoryName}
          </p>
        )}

        <div className="flex items-end justify-between mt-4">
          <div>
            <span className="text-xs text-earthbrown-500">起租价</span>
            <div className="flex items-baseline gap-0.5">
              <span className="text-xl font-bold text-warmorange-600">¥{minPrice}</span>
              <span className="text-xs text-earthbrown-500">/天</span>
            </div>
          </div>

          <button
            className="w-10 h-10 rounded-xl bg-gradient-to-br from-forest-500 to-forest-700 text-white flex items-center justify-center shadow-lg shadow-forest-500/20 group-hover:shadow-xl group-hover:shadow-forest-500/30 group-hover:scale-110 transition-all"
            onClick={(e) => e.preventDefault()}
          >
            <ShoppingCart className="w-4 h-4" />
          </button>
        </div>

        {equipment.skus && equipment.skus.length > 0 && (
          <div className="mt-3 pt-3 border-t border-earthbrown-100 flex items-center gap-4 text-xs text-earthbrown-500">
            <span className="flex items-center gap-1">
              <CalendarDays className="w-3 h-3" />
              {equipment.skus.length}种规格
            </span>
            <span>库存 {totalStock} 件</span>
          </div>
        )}
      </div>
    </Link>
  )
}
