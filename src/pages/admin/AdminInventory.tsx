import { useState, useEffect, useCallback } from 'react'
import {
  Search,
  Plus,
  AlertTriangle,
  CheckCircle,
  Wrench,
  Package,
  TrendingDown,
  Calendar,
  Filter,
  ChevronLeft,
  ChevronRight,
  X,
  ChevronDown,
} from 'lucide-react'
import { inventoryApi, equipmentApi } from '@/lib/api'
import type {
  EquipmentSKUWithStatus,
  InventoryStats,
  DamageRecord,
  InspectionRecord,
  DamageLevel,
  Equipment,
} from '@/types'
import { DamageLevelLabels, DamageLevelCompensationRates } from '@/types'
import { useAuthStore, useToastStore } from '@/store'
import { cn } from '@/lib/utils'
import Skeleton from '@/components/Skeleton'

interface SkuWithEquipment extends Omit<EquipmentSKUWithStatus, 'equipmentId'> {
  equipmentId: number
  equipmentName: string
}

type StockStatus = 'all' | 'normal' | 'low' | 'out' | 'damaged' | 'maintenance'

const STATUS_OPTIONS: { value: StockStatus; label: string }[] = [
  { value: 'all', label: '全部状态' },
  { value: 'normal', label: '库存充足' },
  { value: 'low', label: '库存预警' },
  { value: 'out', label: '库存耗尽' },
  { value: 'damaged', label: '已损坏' },
  { value: 'maintenance', label: '维修中' },
]

const STATUS_BADGE: Record<string, string> = {
  available: 'bg-green-100 text-green-700',
  damaged: 'bg-red-100 text-red-700',
  maintenance: 'bg-amber-100 text-amber-700',
  disabled: 'bg-gray-100 text-gray-600',
}

interface InspectionForm {
  skuId: number | ''
  orderId: string | null
  statusResult: string
  notes: string
}

export default function AdminInventory() {
  const { user } = useAuthStore()
  const { showToast } = useToastStore()

  const [stats, setStats] = useState<InventoryStats | null>(null)
  const [skus, setSkus] = useState<SkuWithEquipment[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)

  const [page, setPage] = useState(1)
  const [pageSize] = useState(15)
  const [keyword, setKeyword] = useState('')
  const [keywordInput, setKeywordInput] = useState('')
  const [statusFilter, setStatusFilter] = useState<StockStatus>('all')

  const [showInspection, setShowInspection] = useState(false)
  const [inspectionSku, setInspectionSku] = useState<SkuWithEquipment | null>(null)
  const [inspectionForm, setInspectionForm] = useState<InspectionForm>({
    skuId: '',
    orderId: null,
    statusResult: 'normal',
    notes: '',
  })
  const [inspectionSubmitting, setInspectionSubmitting] = useState(false)

  const [damageRecords, setDamageRecords] = useState<DamageRecord[]>([])
  const [inspectionRecords, setInspectionRecords] = useState<InspectionRecord[]>([])
  const [activeTab, setActiveTab] = useState<'inventory' | 'damage' | 'inspection'>('inventory')
  const [selectedSkuId, setSelectedSkuId] = useState<number | null>(null)

  const fetchStats = useCallback(() => {
    inventoryApi.getStats().then((res) => {
      if (res.success) setStats(res.data)
    })
  }, [])

const fetchSkus = useCallback(() => {
    setLoading(true)
    equipmentApi.getList({ page, pageSize, keyword: keyword || undefined }).then((res) => {
      if (res.success) {
        const allSkus: SkuWithEquipment[] = []
        res.data.forEach((eq: Equipment) => {
          eq.skus?.forEach((sku) => {
            allSkus.push({
              ...sku,
              equipmentName: eq.name,
              equipmentId: eq.id,
            })
          })
        })
        setSkus(allSkus)
        setTotal(res.pagination?.total || 0)
      }
    }).finally(() => setLoading(false))
  }, [page, pageSize, keyword])

  useEffect(() => {
    fetchStats()
    fetchSkus()
  }, [fetchStats, fetchSkus])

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

  const getStockStatus = (sku: EquipmentSKUWithStatus): StockStatus => {
    if (sku.status === 'damaged') return 'damaged'
    if (sku.status === 'maintenance') return 'maintenance'
    const available = sku.availableStock ?? sku.totalStock
    if (available === 0) return 'out'
    if (available <= 3) return 'low'
    return 'normal'
  }

  const getStockStatusBadge = (status: StockStatus) => {
    const badges: Record<StockStatus, string> = {
      all: '',
      normal: 'bg-green-100 text-green-700',
      low: 'bg-amber-100 text-amber-700',
      out: 'bg-red-100 text-red-700',
      damaged: 'bg-red-100 text-red-700',
      maintenance: 'bg-blue-100 text-blue-700',
    }
    return badges[status]
  }

  const getStockStatusLabel = (status: StockStatus) => {
    const labels: Record<StockStatus, string> = {
      all: '',
      normal: '库存充足',
      low: '库存预警',
      out: '库存耗尽',
      damaged: '已损坏',
      maintenance: '维修中',
    }
    return labels[status]
  }

  const filteredSkus = skus.filter((sku) => {
    const matchesKeyword = !keyword ||
      sku.specName.toLowerCase().includes(keyword.toLowerCase()) ||
      sku.equipmentName?.toLowerCase().includes(keyword.toLowerCase())
    const matchesStatus = statusFilter === 'all' || getStockStatus(sku) === statusFilter
    return matchesKeyword && matchesStatus
  })

  const handleSearch = () => {
    setKeyword(keywordInput)
    setPage(1)
  }

  const openInspection = (sku: SkuWithEquipment) => {
    setInspectionSku(sku)
    setInspectionForm({
      skuId: sku.id,
      orderId: null,
      statusResult: 'normal',
      notes: '',
    })
    setShowInspection(true)
  }

  const handleInspectionSubmit = async () => {
    if (!inspectionForm.skuId) {
      showToast('warning', '请选择SKU')
      return
    }
    setInspectionSubmitting(true)
    try {
      await inventoryApi.doInspection(inspectionForm.skuId, {
        orderId: inspectionForm.orderId,
        statusResult: inspectionForm.statusResult,
        notes: inspectionForm.notes,
      })
      showToast('success', '巡检记录已提交')
      setShowInspection(false)
      fetchStats()
      fetchSkus()
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : '提交失败')
    } finally {
      setInspectionSubmitting(false)
    }
  }

  const loadDamageRecords = useCallback((skuId: number) => {
    inventoryApi.listDamages(skuId).then((res) => {
      if (res.success) setDamageRecords(res.data.list)
    })
  }, [])

  const loadInspectionRecords = useCallback((skuId: number) => {
    inventoryApi.listInspections(skuId).then((res) => {
      if (res.success) setInspectionRecords(res.data.list)
    })
  }, [])

  const handleSkuClick = (skuId: number) => {
    setSelectedSkuId(skuId)
    loadDamageRecords(skuId)
    loadInspectionRecords(skuId)
  }

  return (
    <div className="container mx-auto py-8">
      <div className="mb-8">
        <h1 className="font-serif text-3xl lg:text-4xl font-bold text-earthbrown-800 mb-2">
          库存管理
        </h1>
        <p className="text-earthbrown-500">实时库存统计、设备巡检与损坏记录</p>
      </div>

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-2xl shadow-card p-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-forest-100 flex items-center justify-center">
                <Package className="w-6 h-6 text-forest-600" />
              </div>
              <div>
                <p className="text-sm text-earthbrown-500">总SKU数</p>
                <p className="text-2xl font-bold text-earthbrown-800">{stats.totalSkus}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow-card p-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-warmorange-100 flex items-center justify-center">
                <TrendingDown className="w-6 h-6 text-warmorange-600" />
              </div>
              <div>
                <p className="text-sm text-earthbrown-500">库存预警</p>
                <p className="text-2xl font-bold text-amber-600">{stats.lowStockAlerts}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow-card p-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-earthbrown-500">损坏设备</p>
                <p className="text-2xl font-bold text-red-600">{stats.damagedCount}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow-card p-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
                <Wrench className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-earthbrown-500">维修中</p>
                <p className="text-2xl font-bold text-blue-600">
                  {stats.totalEquipmentCount - stats.totalSkus}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-card overflow-hidden">
        <div className="flex border-b border-earthbrown-100">
          {[
            { key: 'inventory', label: '库存列表' },
            { key: 'damage', label: '损坏记录' },
            { key: 'inspection', label: '巡检记录' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as typeof activeTab)}
              className={cn(
                'px-6 py-4 font-medium text-sm transition-colors',
                activeTab === tab.key
                  ? 'text-forest-600 border-b-2 border-forest-500 bg-forest-50/50'
                  : 'text-earthbrown-600 hover:text-earthbrown-800 hover:bg-earthbrown-50',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'inventory' && (
          <>
            <div className="p-5 border-b border-earthbrown-100 flex flex-col md:flex-row md:items-center gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earthbrown-400" />
                <input
                  type="text"
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  placeholder="搜索装备名称或规格..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-cream-50 border border-earthbrown-100 text-sm focus:ring-2 focus:ring-forest-500/30 focus:border-forest-400 outline-none"
                />
              </div>
              <div className="flex items-center gap-3">
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as StockStatus)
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

            <div className="overflow-x-auto">
              {loading ? (
                <div className="p-6 space-y-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex gap-4">
                      <Skeleton className="h-10 w-16" />
                      <Skeleton className="h-10 flex-1" />
                      <Skeleton className="h-10 w-24" />
                      <Skeleton className="h-10 w-20" />
                      <Skeleton className="h-10 w-32" />
                      <Skeleton className="h-10 w-20" />
                    </div>
                  ))}
                </div>
              ) : filteredSkus.length === 0 ? (
                <div className="py-20 text-center">
                  <Package className="w-12 h-12 mx-auto mb-4 text-earthbrown-300" />
                  <p className="text-earthbrown-500">暂无库存数据</p>
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-earthbrown-50/60 border-b border-earthbrown-100">
                      <th className="text-left px-5 py-3.5 font-semibold text-earthbrown-700">SKU</th>
                      <th className="text-left px-5 py-3.5 font-semibold text-earthbrown-700">装备名称</th>
                      <th className="text-left px-5 py-3.5 font-semibold text-earthbrown-700">规格</th>
                      <th className="text-center px-5 py-3.5 font-semibold text-earthbrown-700">库存</th>
                      <th className="text-center px-5 py-3.5 font-semibold text-earthbrown-700">状态</th>
                      <th className="text-center px-5 py-3.5 font-semibold text-earthbrown-700">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSkus.map((sku) => {
                      const stockStatus = getStockStatus(sku)
                      return (
                        <tr
                          key={sku.id}
                          className={cn(
                            'border-b border-earthbrown-50 hover:bg-cream-50/50 transition-colors cursor-pointer',
                            selectedSkuId === sku.id ? 'bg-forest-50' : '',
                          )}
                          onClick={() => handleSkuClick(sku.id)}
                        >
                          <td className="px-5 py-4 text-earthbrown-500 font-mono text-xs">#{sku.id}</td>
                          <td className="px-5 py-4">
                            <span className="font-medium text-earthbrown-800">{sku.equipmentName}</span>
                          </td>
                          <td className="px-5 py-4 text-earthbrown-600">{sku.specName}</td>
                          <td className="px-5 py-4 text-center">
                            <span className={cn(
                              'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium',
                              stockStatus === 'low' ? 'bg-amber-100 text-amber-700' :
                              stockStatus === 'out' ? 'bg-red-100 text-red-700' :
                              'bg-green-100 text-green-700',
                            )}>
                              {stockStatus === 'low' && <AlertTriangle className="w-3 h-3" />}
                              {stockStatus === 'out' && <TrendingDown className="w-3 h-3" />}
                              {sku.availableStock ?? sku.totalStock}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-center">
                            <span className={cn('badge', STATUS_BADGE[sku.status || 'available'])}>
                              {STATUS_OPTIONS.find((s) => s.value === stockStatus)?.label ||
                                STATUS_BADGE[sku.status || 'available']}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                openInspection(sku)
                              }}
                              className="btn-primary text-xs"
                            >
                              <CheckCircle className="w-3.5 h-3.5 mr-1" />
                              巡检
                            </button>
                          </td>
                        </tr>
                      )
                    })}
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
          </>
        )}

        {(activeTab === 'damage' || activeTab === 'inspection') && (
          <div className="p-6">
            {selectedSkuId ? (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-earthbrown-800">
                    SKU #{selectedSkuId} 的{activeTab === 'damage' ? '损坏记录' : '巡检记录'}
                  </h3>
                  <button
                    onClick={() => setSelectedSkuId(null)}
                    className="text-sm text-earthbrown-500 hover:text-earthbrown-700"
                  >
                    返回列表
                  </button>
                </div>
                {activeTab === 'damage' ? (
                  damageRecords.length > 0 ? (
                    <div className="space-y-4">
                      {damageRecords.map((record) => (
                        <div key={record.id} className="bg-red-50 rounded-xl p-4 border border-red-100">
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="flex items-center gap-2 mb-2">
                                <span className="font-semibold text-earthbrown-800">
                                  记录 #{record.id}
                                </span>
                                <span className={cn(
                                  'px-2 py-0.5 rounded-full text-xs font-medium',
                                  record.level === 'minor' ? 'bg-yellow-100 text-yellow-700' :
                                  record.level === 'moderate' ? 'bg-orange-100 text-orange-700' :
                                  record.level === 'severe' ? 'bg-red-100 text-red-700' :
                                  record.level === 'total' ? 'bg-purple-100 text-purple-700' :
                                  'bg-gray-100 text-gray-600',
                                )}>
                                  {DamageLevelLabels[record.level as DamageLevel]}
                                </span>
                              </div>
                              <p className="text-sm text-earthbrown-600">{record.description}</p>
                              <p className="text-xs text-earthbrown-500 mt-2">
                                报告人: #{record.reportedBy} · {record.createdAt.split('T')[0]}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-sm text-earthbrown-500">预估赔偿</p>
                              <p className="font-bold text-red-600">
                                ¥{(record.level ? record.level === 'total' ? 100 :
                                  DamageLevelCompensationRates[record.level as DamageLevel] * 100 : 0)}%
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <AlertTriangle className="w-12 h-12 mx-auto mb-4 text-earthbrown-300" />
                      <p className="text-earthbrown-500">暂无损坏记录</p>
                    </div>
                  )
                ) : inspectionRecords.length > 0 ? (
                  <div className="space-y-4">
                    {inspectionRecords.map((record) => (
                      <div key={record.id} className="bg-blue-50 rounded-xl p-4 border border-blue-100">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center gap-2 mb-2">
                              <span className="font-semibold text-earthbrown-800">
                                巡检 #{record.id}
                              </span>
                              <span className={cn(
                                'px-2 py-0.5 rounded-full text-xs font-medium',
                                record.statusResult === 'normal' || record.statusResult === 'ok' ? 'bg-green-100 text-green-700' :
                                record.statusResult.includes('damaged') ? 'bg-red-100 text-red-700' :
                                'bg-amber-100 text-amber-700',
                              )}>
                                {record.statusResult === 'normal' || record.statusResult === 'ok' ? '正常' :
                                record.statusResult.includes('damaged') ? '损坏' : '待维修'}
                              </span>
                            </div>
                            <p className="text-sm text-earthbrown-600">{record.notes}</p>
                            <p className="text-xs text-earthbrown-500 mt-2">
                              巡检人: #{record.inspectorId} · {record.createdAt.split('T')[0]}
                            </p>
                          </div>
                          <Calendar className="w-8 h-8 text-earthbrown-300" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <CheckCircle className="w-12 h-12 mx-auto mb-4 text-earthbrown-300" />
                    <p className="text-earthbrown-500">暂无巡检记录</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-16">
                <Package className="w-16 h-16 mx-auto mb-4 text-earthbrown-300" />
                <p className="text-earthbrown-500">请从左侧列表选择一个SKU查看详情</p>
              </div>
            )}
          </div>
        )}
      </div>

      {showInspection && inspectionSku && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowInspection(false)} />
          <div className="relative bg-white rounded-2xl shadow-card-hover w-full max-w-md">
            <div className="px-6 py-5 border-b border-earthbrown-100 flex items-center justify-between">
              <h2 className="text-lg font-bold text-earthbrown-800">设备巡检</h2>
              <button onClick={() => setShowInspection(false)} className="p-1.5 rounded-lg hover:bg-earthbrown-50">
                <X className="w-5 h-5 text-earthbrown-500" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-5">
              <div className="bg-forest-50 rounded-xl p-4">
                <p className="text-sm text-forest-700">
                  SKU: <span className="font-semibold">{inspectionSku.specName}</span>
                </p>
                <p className="text-sm text-forest-700 mt-1">
                  所属装备: <span className="font-semibold">{inspectionSku.equipmentName}</span>
                </p>
              </div>
              <div>
                <label className="label-base">巡检结果</label>
                <div className="relative">
                  <select
                    value={inspectionForm.statusResult}
                    onChange={(e) => setInspectionForm((f) => ({ ...f, statusResult: e.target.value }))}
                    className="input-base pr-10"
                  >
                    <option value="normal">正常</option>
                    <option value="minor_damage">轻微损坏</option>
                    <option value="moderate_damage">中度损坏</option>
                    <option value="severe_damage">严重损坏</option>
                    <option value="needs_repair">需要维修</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earthbrown-400 pointer-events-none" />
                </div>
              </div>
              <div>
                <label className="label-base">订单号（可选）</label>
                <input
                  type="text"
                  value={inspectionForm.orderId || ''}
                  onChange={(e) => setInspectionForm((f) => ({ ...f, orderId: e.target.value || null }))}
                  className="input-base"
                  placeholder="关联订单号"
                />
              </div>
              <div>
                <label className="label-base">备注</label>
                <textarea
                  value={inspectionForm.notes}
                  onChange={(e) => setInspectionForm((f) => ({ ...f, notes: e.target.value }))}
                  className="input-base min-h-[80px] resize-y"
                  placeholder="巡检备注..."
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-earthbrown-100 flex justify-end gap-3">
              <button onClick={() => setShowInspection(false)} className="btn-secondary text-sm">
                取消
              </button>
              <button onClick={handleInspectionSubmit} disabled={inspectionSubmitting} className="btn-primary text-sm">
                {inspectionSubmitting ? '提交中...' : '提交巡检'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}