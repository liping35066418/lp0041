import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Filter,
  SlidersHorizontal,
  Grid3X3,
  List as ListIcon,
  ChevronLeft,
  ChevronRight,
  Search as SearchIcon,
  X,
  Sparkles,
} from 'lucide-react'
import { equipmentApi } from '@/lib/api'
import type { Equipment, EquipmentCategory, EquipmentSKUWithStatus } from '@/types'
import EquipmentCard from '@/components/EquipmentCard'
import Skeleton from '@/components/Skeleton'
import { cn } from '@/lib/utils'

export default function EquipmentList() {
  const [params, setParams] = useSearchParams()
  const [categories, setCategories] = useState<EquipmentCategory[]>([])
  const [equipments, setEquipments] = useState<(Equipment & { skus?: EquipmentSKUWithStatus[] })[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [filtersOpen, setFiltersOpen] = useState(false)

  const page = Number(params.get('page') || 1)
  const pageSize = Number(params.get('pageSize') || 12)
  const keyword = params.get('keyword') || ''
  const categoryId = params.get('categoryId') || ''
  const sortBy = params.get('sortBy') || 'default'

  useEffect(() => {
    equipmentApi.getCategories().then((res) => {
      if (res.success) setCategories(res.data)
    })
  }, [])

  useEffect(() => {
    setLoading(true)
    equipmentApi
      .getList({
        page,
        pageSize,
        keyword: keyword || undefined,
        categoryId: categoryId || undefined,
        sortBy: sortBy !== 'default' ? sortBy : undefined,
      })
      .then((res) => {
        if (res.success) {
          setEquipments(res.data)
          setTotal(res.pagination?.total ?? 0)
        }
      })
      .finally(() => setLoading(false))
  }, [page, pageSize, keyword, categoryId, sortBy])

  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  const updateParams = (changes: Record<string, string | number | undefined>) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([k, v]) => {
      if (v === undefined || v === '' || v === null) next.delete(k)
      else next.set(k, String(v))
    })
    setParams(next)
  }

  const sortOptions = [
    { value: 'default', label: '综合排序' },
    { value: 'price-asc', label: '价格从低到高' },
    { value: 'price-desc', label: '价格从高到低' },
    { value: 'stock', label: '库存优先' },
  ]

  return (
    <div className="container mx-auto py-8 lg:py-12">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 text-sm text-earthbrown-500 mb-3">
          <Link to="/" className="hover:text-forest-600 transition-colors">
            首页
          </Link>
          <span>/</span>
          <span className="text-earthbrown-700 font-medium">装备商城</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl lg:text-4xl font-bold text-earthbrown-800 mb-2">
              装备商城
            </h1>
            <p className="text-earthbrown-500">
              共找到 <span className="text-forest-600 font-semibold">{total || '...'}</span> 款专业户外装备
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earthbrown-400" />
              <input
                type="text"
                defaultValue={keyword}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    updateParams({ keyword: (e.target as HTMLInputElement).value, page: 1 })
                  }
                }}
                placeholder="搜索装备名称..."
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white border border-earthbrown-200 text-sm focus:ring-2 focus:ring-forest-500/30 focus:border-forest-400 outline-none"
              />
              {keyword && (
                <button
                  onClick={() => updateParams({ keyword: undefined })}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-full hover:bg-earthbrown-100"
                >
                  <X className="w-3.5 h-3.5 text-earthbrown-400" />
                </button>
              )}
            </div>

            <button
              onClick={() => setFiltersOpen((v) => !v)}
              className={cn(
                'lg:hidden flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors',
                filtersOpen || categoryId
                  ? 'bg-forest-50 border-forest-200 text-forest-700'
                  : 'bg-white border-earthbrown-200 text-earthbrown-600 hover:bg-earthbrown-50',
              )}
            >
              <Filter className="w-4 h-4" />
              筛选
            </button>

            <select
              value={sortBy}
              onChange={(e) => updateParams({ sortBy: e.target.value, page: 1 })}
              className="px-4 py-2.5 rounded-xl bg-white border border-earthbrown-200 text-sm text-earthbrown-700 focus:ring-2 focus:ring-forest-500/30 outline-none"
            >
              {sortOptions.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>

            <div className="hidden md:flex items-center rounded-xl bg-white border border-earthbrown-200 overflow-hidden">
              <button
                onClick={() => setViewMode('grid')}
                className={cn(
                  'p-2.5 transition-colors',
                  viewMode === 'grid' ? 'bg-forest-50 text-forest-700' : 'text-earthbrown-500 hover:bg-earthbrown-50',
                )}
                aria-label="grid"
              >
                <Grid3X3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={cn(
                  'p-2.5 transition-colors',
                  viewMode === 'list' ? 'bg-forest-50 text-forest-700' : 'text-earthbrown-500 hover:bg-earthbrown-50',
                )}
                aria-label="list"
              >
                <ListIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-6 lg:gap-8">
        {/* Sidebar Filters */}
        <aside
          className={cn(
            'w-64 flex-shrink-0 transition-all',
            filtersOpen ? 'fixed inset-0 z-50 bg-black/50 lg:bg-transparent lg:static lg:block' : 'hidden lg:block',
          )}
          onClick={(e) => {
            if (filtersOpen && e.target === e.currentTarget) setFiltersOpen(false)
          }}
        >
          <div className={cn('bg-white rounded-2xl shadow-card p-5 h-full', filtersOpen ? 'w-80 max-w-[90vw] h-auto' : '')}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-earthbrown-800 flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-forest-600" />
                筛选条件
              </h3>
              <button
                onClick={() => setFiltersOpen(false)}
                className="lg:hidden p-1.5 rounded-lg hover:bg-earthbrown-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mb-6">
              <h4 className="text-xs font-semibold text-earthbrown-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Sparkles className="w-3 h-3" />
                装备分类
              </h4>
              <div className="space-y-1">
                <button
                  onClick={() => updateParams({ categoryId: undefined, page: 1 })}
                  className={cn(
                    'w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm transition-colors',
                    !categoryId
                      ? 'bg-forest-50 text-forest-700 font-medium'
                      : 'text-earthbrown-600 hover:bg-earthbrown-50',
                  )}
                >
                  <span>全部装备</span>
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => updateParams({ categoryId: c.id, page: 1 })}
                    className={cn(
                      'w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm transition-colors',
                      String(categoryId) === String(c.id)
                        ? 'bg-forest-50 text-forest-700 font-medium'
                        : 'text-earthbrown-600 hover:bg-earthbrown-50',
                    )}
                  >
                    <span>{c.name}</span>
                    <span className="text-xs text-earthbrown-400">{c.equipmentCount || 0}</span>
                  </button>
                ))}
              </div>
            </div>

            {(categoryId || keyword) && (
              <button
                onClick={() => updateParams({ categoryId: undefined, keyword: undefined, page: 1 })}
                className="w-full px-4 py-2.5 rounded-xl bg-earthbrown-50 text-earthbrown-600 text-sm font-medium hover:bg-earthbrown-100 transition-colors"
              >
                清除筛选
              </button>
            )}
          </div>
        </aside>

        {/* Results */}
        <div className="flex-1 min-w-0">
          {loading ? (
            <div
              className={cn(
                'gap-5 lg:gap-6',
                viewMode === 'grid'
                  ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
                  : 'flex flex-col',
              )}
            >
              {Array.from({ length: 9 }).map((_, i) => (
                <div
                  key={i}
                  className={cn(
                    'bg-white rounded-2xl overflow-hidden shadow-card',
                    viewMode === 'list' && 'flex',
                  )}
                >
                  <Skeleton variant="card" className={cn(viewMode === 'list' && 'w-72 flex-shrink-0')} />
                  <div className="p-4 space-y-3 flex-1">
                    <Skeleton variant="md" />
                    <Skeleton variant="text" className="w-2/3" />
                    <Skeleton variant="text" className="w-1/2" />
                    <div className="flex gap-2 pt-2">
                      <Skeleton variant="sm" className="w-16" />
                      <Skeleton variant="sm" className="w-16" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : equipments.length === 0 ? (
            <div className="py-24 text-center">
              <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-earthbrown-50 flex items-center justify-center">
                <SearchIcon className="w-10 h-10 text-earthbrown-300" />
              </div>
              <h3 className="text-xl font-semibold text-earthbrown-700 mb-2">暂无匹配的装备</h3>
              <p className="text-earthbrown-500 mb-6">试试调整筛选条件或清除关键词</p>
              <Link to="/equipment" className="btn-primary inline-flex">
                查看全部装备
              </Link>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 lg:gap-6">
              {equipments.map((eq) => (
                <EquipmentCard key={eq.id} equipment={eq} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {equipments.map((eq) => (
                <Link
                  key={eq.id}
                  to={`/equipment/${eq.id}`}
                  className="group flex flex-col sm:flex-row bg-white rounded-2xl overflow-hidden shadow-card hover:shadow-card-hover transition-all hover:-translate-y-0.5"
                >
                  <div className="relative sm:w-72 aspect-[4/3] sm:aspect-auto flex-shrink-0 bg-gradient-to-br from-forest-100 to-earthbrown-100 overflow-hidden">
                    <img
                      src={`https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=${encodeURIComponent(
                        `outdoor camping ${eq.name || 'equipment'} professional product photo`,
                      )}&image_size=square_hd`}
                      alt={eq.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-5 flex flex-col flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <h3 className="font-semibold text-lg text-earthbrown-800 group-hover:text-forest-700 transition-colors line-clamp-1">
                        {eq.name}
                      </h3>
                      <span className="flex-shrink-0 text-warmorange-600 font-bold text-lg">
                        ¥{eq.skus?.[0]?.dailyPrice || 0}
                        <span className="text-xs font-normal text-earthbrown-500">/天起</span>
                      </span>
                    </div>
                    {eq.categoryName && (
                      <p className="text-sm text-earthbrown-500 mb-3">{eq.categoryName}</p>
                    )}
                    {eq.description && (
                      <p className="text-sm text-earthbrown-600 line-clamp-2 flex-1 mb-4">
                        {eq.description}
                      </p>
                    )}
                    <div className="flex items-center justify-between pt-3 border-t border-earthbrown-100">
                      <div className="text-xs text-earthbrown-500">
                        库存 <span className="font-medium text-earthbrown-700">{eq.skus?.reduce((s, x) => s + (x.totalStock || 0), 0) || 0}</span> 件 · {eq.skus?.length || 0}种规格
                      </div>
                      <span className="px-4 py-1.5 rounded-xl bg-forest-600 text-white text-sm font-medium shadow-sm group-hover:bg-forest-700 transition-colors">
                        查看详情
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-10">
              <button
                disabled={page <= 1}
                onClick={() => updateParams({ page: page - 1 })}
                className="p-2.5 rounded-xl bg-white border border-earthbrown-200 text-earthbrown-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-earthbrown-50 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }).map((_, i) => {
                  const p = i + 1
                  if (totalPages > 7) {
                    if (p !== 1 && p !== totalPages && Math.abs(p - page) > 2) {
                      if (p === 2 || p === totalPages - 1) {
                        return (
                          <span key={p} className="w-10 text-center text-earthbrown-400">
                            ...
                          </span>
                        )
                      }
                      return null
                    }
                  }
                  return (
                    <button
                      key={p}
                      onClick={() => updateParams({ page: p })}
                      className={cn(
                        'w-10 h-10 rounded-xl text-sm font-medium transition-all',
                        page === p
                          ? 'bg-gradient-to-br from-forest-600 to-forest-700 text-white shadow-lg shadow-forest-600/30'
                          : 'bg-white border border-earthbrown-200 text-earthbrown-600 hover:bg-earthbrown-50',
                      )}
                    >
                      {p}
                    </button>
                  )
                })}
              </div>
              <button
                disabled={page >= totalPages}
                onClick={() => updateParams({ page: page + 1 })}
                className="p-2.5 rounded-xl bg-white border border-earthbrown-200 text-earthbrown-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-earthbrown-50 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
