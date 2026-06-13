import { useState, useEffect, useCallback } from 'react'
import {
  Plus,
  Search,
  Edit3,
  AlertTriangle,
  X,
  ChevronLeft,
  ChevronRight,
  Package,
  Filter,
  ChevronDown,
} from 'lucide-react'
import { equipmentApi } from '@/lib/api'
import type {
  Equipment,
  EquipmentCategory,
  EquipmentSKUWithStatus,
  SkuStatus,
} from '@/types'
import { DamageLevel, DamageLevelLabels, DamageLevelCompensationRates } from '@/types'
import { useAuthStore, useToastStore } from '@/store'
import { cn } from '@/lib/utils'
import Skeleton from '@/components/Skeleton'

type EquipmentStatus = 'all' | 'available' | 'damaged' | 'maintenance' | 'disabled'

const STATUS_OPTIONS: { value: EquipmentStatus; label: string }[] = [
  { value: 'all', label: '全部状态' },
  { value: 'available', label: '可用' },
  { value: 'damaged', label: '已损坏' },
  { value: 'maintenance', label: '维修中' },
  { value: 'disabled', label: '已停用' },
]

const STATUS_BADGE: Record<string, string> = {
  available: 'bg-forest-100 text-forest-700',
  damaged: 'bg-red-100 text-red-700',
  maintenance: 'bg-amber-100 text-amber-700',
  disabled: 'bg-gray-100 text-gray-600',
}

interface SkuFormItem {
  specName: string
  dailyPrice: number
  deposit: number
  totalStock: number
}

interface EquipmentForm {
  name: string
  categoryId: number | ''
  brand: string
  description: string
  dailyPrice: number
  deposit: number
  skus: SkuFormItem[]
}

const EMPTY_FORM: EquipmentForm = {
  name: '',
  categoryId: '',
  brand: '',
  description: '',
  dailyPrice: 0,
  deposit: 0,
  skus: [{ specName: '', dailyPrice: 0, deposit: 0, totalStock: 1 }],
}

interface DamageForm {
  skuId: number | ''
  level: DamageLevel
  description: string
}

export default function AdminEquipment() {
  const { user } = useAuthStore()
  const { showToast } = useToastStore()

  const [categories, setCategories] = useState<EquipmentCategory[]>([])
  const [equipments, setEquipments] = useState<Equipment[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)

  const [page, setPage] = useState(1)
  const [pageSize] = useState(10)
  const [keyword, setKeyword] = useState('')
  const [keywordInput, setKeywordInput] = useState('')
  const [categoryId, setCategoryId] = useState<number | ''>('')
  const [status, setStatus] = useState<EquipmentStatus>('all')

  const [showForm, setShowForm] = useState(false)
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<EquipmentForm>(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)

  const [showDamage, setShowDamage] = useState(false)
  const [damageEquipment, setDamageEquipment] = useState<Equipment | null>(null)
  const [damageForm, setDamageForm] = useState<DamageForm>({
    skuId: '',
    level: DamageLevel.NONE,
    description: '',
  })
  const [damageSubmitting, setDamageSubmitting] = useState(false)

  const fetchCategories = useCallback(() => {
    equipmentApi.getCategories().then((res) => {
      if (res.success) setCategories(res.data)
    })
  }, [])

  const fetchEquipments = useCallback(() => {
    setLoading(true)
    equipmentApi
      .getList({
        page,
        pageSize,
        keyword: keyword || undefined,
        categoryId: categoryId || undefined,
      })
      .then((res) => {
        if (res.success) {
          setEquipments(res.data)
          setTotal(res.pagination?.total ?? 0)
        }
      })
      .finally(() => setLoading(false))
  }, [page, pageSize, keyword, categoryId])

  useEffect(() => {
    fetchCategories()
  }, [fetchCategories])

  useEffect(() => {
    fetchEquipments()
  }, [fetchEquipments])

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

  const getCategoryName = (catId: number) =>
    categories.find((c) => c.id === catId)?.name ?? '-'

  const getSkuCount = (eq: Equipment) => eq.skus?.length ?? 0
  const getEquipmentStatus = (eq: Equipment): string => {
    if (!eq.skus || eq.skus.length === 0) return 'disabled'
    const hasDamaged = eq.skus.some((s) => s.status === 'damaged')
    const hasMaintenance = eq.skus.some((s) => s.status === 'maintenance')
    if (hasDamaged) return 'damaged'
    if (hasMaintenance) return 'maintenance'
    if (eq.skus.every((s) => s.status === 'disabled')) return 'disabled'
    return 'available'
  }

  const filteredEquipments = status === 'all'
    ? equipments
    : equipments.filter((eq) => getEquipmentStatus(eq) === status)

  const handleSearch = () => {
    setKeyword(keywordInput)
    setPage(1)
  }

  const openCreate = () => {
    setFormMode('create')
    setEditingId(null)
    setForm(EMPTY_FORM)
    setShowForm(true)
  }

  const openEdit = (eq: Equipment) => {
    setFormMode('edit')
    setEditingId(eq.id)
    setForm({
      name: eq.name,
      categoryId: eq.categoryId,
      brand: eq.brand,
      description: eq.description,
      dailyPrice: eq.skus?.[0]?.dailyPrice ?? 0,
      deposit: eq.skus?.[0]?.deposit ?? 0,
      skus:
        eq.skus?.map((s) => ({
          specName: s.specName,
          dailyPrice: s.dailyPrice,
          deposit: s.deposit,
          totalStock: s.totalStock,
        })) ?? [],
    })
    setShowForm(true)
  }

  const openDamage = (eq: Equipment) => {
    setDamageEquipment(eq)
    setDamageForm({ skuId: '', level: DamageLevel.NONE, description: '' })
    setShowDamage(true)
  }

  const handleFormSubmit = async () => {
    if (!form.name.trim()) {
      showToast('warning', '请输入装备名称')
      return
    }
    if (!form.categoryId) {
      showToast('warning', '请选择分类')
      return
    }
    setSubmitting(true)
    try {
      if (formMode === 'create') {
        await equipmentApi.createEquipment({
          name: form.name,
          categoryId: form.categoryId,
          brand: form.brand,
          description: form.description,
          dailyPrice: form.dailyPrice,
          deposit: form.deposit,
          skus: form.skus,
        })
        showToast('success', '装备创建成功')
      } else if (editingId) {
        await equipmentApi.updateEquipment(editingId, {
          name: form.name,
          categoryId: form.categoryId,
          brand: form.brand,
          description: form.description,
          dailyPrice: form.dailyPrice,
          deposit: form.deposit,
          skus: form.skus,
        })
        showToast('success', '装备更新成功')
      }
      setShowForm(false)
      fetchEquipments()
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : '操作失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDamageSubmit = async () => {
    if (!damageForm.skuId) {
      showToast('warning', '请选择SKU')
      return
    }
    if (!damageEquipment) return
    setDamageSubmitting(true)
    try {
      await equipmentApi.registerDamage(damageEquipment.id, {
        skuId: damageForm.skuId as number,
        level: damageForm.level,
        description: damageForm.description,
      })
      showToast('success', '损坏报告已提交')
      setShowDamage(false)
      fetchEquipments()
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : '提交失败')
    } finally {
      setDamageSubmitting(false)
    }
  }

  const calcCompensation = () => {
    if (!damageEquipment || !damageForm.skuId || damageForm.level === DamageLevel.NONE) return 0
    const sku = damageEquipment.skus?.find((s) => s.id === damageForm.skuId)
    if (!sku) return 0
    return Math.round(sku.deposit * DamageLevelCompensationRates[damageForm.level] * 100) / 100
  }

  const addSku = () =>
    setForm((f) => ({
      ...f,
      skus: [...f.skus, { specName: '', dailyPrice: 0, deposit: 0, totalStock: 1 }],
    }))

  const removeSku = (idx: number) =>
    setForm((f) => ({
      ...f,
      skus: f.skus.filter((_, i) => i !== idx),
    }))

  const updateSku = (idx: number, field: keyof SkuFormItem, value: string | number) =>
    setForm((f) => ({
      ...f,
      skus: f.skus.map((s, i) => (i === idx ? { ...s, [field]: value } : s)),
    }))

  return (
    <div className="container mx-auto py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="font-serif text-3xl lg:text-4xl font-bold text-earthbrown-800 mb-2">
          装备管理
        </h1>
        <p className="text-earthbrown-500">管理所有户外装备、SKU和损坏报告</p>
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-2xl shadow-card p-5 mb-6">
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earthbrown-400" />
            <input
              type="text"
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="搜索装备名称..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-cream-50 border border-earthbrown-100 text-sm focus:ring-2 focus:ring-forest-500/30 focus:border-forest-400 outline-none"
            />
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value ? Number(e.target.value) : '')
                setPage(1)
              }}
              className="px-4 py-2.5 rounded-xl bg-cream-50 border border-earthbrown-100 text-sm text-earthbrown-700 focus:ring-2 focus:ring-forest-500/30 outline-none"
            >
              <option value="">全部分类</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as EquipmentStatus)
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

            <div className="flex-1" />

            <button onClick={openCreate} className="btn-primary text-sm">
              <Plus className="w-4 h-4" />
              添加装备
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-card overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex gap-4">
                <Skeleton className="h-10 w-16" />
                <Skeleton className="h-10 flex-1" />
                <Skeleton className="h-10 w-24" />
                <Skeleton className="h-10 w-20" />
                <Skeleton className="h-10 w-32" />
              </div>
            ))}
          </div>
        ) : filteredEquipments.length === 0 ? (
          <div className="py-20 text-center">
            <Package className="w-12 h-12 mx-auto mb-4 text-earthbrown-300" />
            <p className="text-earthbrown-500">暂无装备数据</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-earthbrown-50/60 border-b border-earthbrown-100">
                  <th className="text-left px-5 py-3.5 font-semibold text-earthbrown-700">ID</th>
                  <th className="text-left px-5 py-3.5 font-semibold text-earthbrown-700">名称</th>
                  <th className="text-left px-5 py-3.5 font-semibold text-earthbrown-700">分类</th>
                  <th className="text-left px-5 py-3.5 font-semibold text-earthbrown-700">品牌</th>
                  <th className="text-center px-5 py-3.5 font-semibold text-earthbrown-700">SKU数</th>
                  <th className="text-center px-5 py-3.5 font-semibold text-earthbrown-700">状态</th>
                  <th className="text-center px-5 py-3.5 font-semibold text-earthbrown-700">操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredEquipments.map((eq) => {
                  const eqStatus = getEquipmentStatus(eq)
                  return (
                    <tr
                      key={eq.id}
                      className="border-b border-earthbrown-50 hover:bg-cream-50/50 transition-colors"
                    >
                      <td className="px-5 py-4 text-earthbrown-500 font-mono text-xs">#{eq.id}</td>
                      <td className="px-5 py-4">
                        <span className="font-medium text-earthbrown-800">{eq.name}</span>
                      </td>
                      <td className="px-5 py-4 text-earthbrown-600">
                        {eq.categoryName ?? getCategoryName(eq.categoryId)}
                      </td>
                      <td className="px-5 py-4 text-earthbrown-600">{eq.brand || '-'}</td>
                      <td className="px-5 py-4 text-center">
                        <span className="badge bg-forest-50 text-forest-700">
                          {getSkuCount(eq)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className={cn('badge', STATUS_BADGE[eqStatus] ?? 'bg-gray-100 text-gray-600')}>
                          {STATUS_OPTIONS.find((s) => s.value === eqStatus)?.label ?? eqStatus}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => openEdit(eq)}
                            className="p-2 rounded-lg text-earthbrown-500 hover:text-forest-600 hover:bg-forest-50 transition-colors"
                            title="编辑"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openDamage(eq)}
                            className="p-2 rounded-lg text-earthbrown-500 hover:text-warmorange-600 hover:bg-warmorange-50 transition-colors"
                            title="损坏报告"
                          >
                            <AlertTriangle className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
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
              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }).map((_, i) => {
                  const p = i + 1
                  if (totalPages > 7 && p !== 1 && p !== totalPages && Math.abs(p - page) > 2) {
                    if (p === 2 || p === totalPages - 1) {
                      return (
                        <span key={p} className="w-10 text-center text-earthbrown-400">
                          ...
                        </span>
                      )
                    }
                    return null
                  }
                  return (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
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
                onClick={() => setPage((p) => p + 1)}
                className="p-2 rounded-xl bg-white border border-earthbrown-200 text-earthbrown-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-earthbrown-50 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowForm(false)} />
          <div className="relative bg-white rounded-2xl shadow-card-hover w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white rounded-t-2xl z-10 px-6 py-5 border-b border-earthbrown-100 flex items-center justify-between">
              <h2 className="text-lg font-bold text-earthbrown-800">
                {formMode === 'create' ? '添加装备' : '编辑装备'}
              </h2>
              <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-earthbrown-50">
                <X className="w-5 h-5 text-earthbrown-500" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-5">
              <div>
                <label className="label-base">装备名称</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="input-base"
                  placeholder="输入装备名称"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label-base">分类</label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm((f) => ({ ...f, categoryId: Number(e.target.value) }))}
                    className="input-base"
                  >
                    <option value="">选择分类</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label-base">品牌</label>
                  <input
                    type="text"
                    value={form.brand}
                    onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
                    className="input-base"
                    placeholder="品牌名称"
                  />
                </div>
              </div>

              <div>
                <label className="label-base">描述</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="input-base min-h-[80px] resize-y"
                  placeholder="装备描述"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label-base">默认日租价 (¥)</label>
                  <input
                    type="number"
                    value={form.dailyPrice}
                    onChange={(e) => setForm((f) => ({ ...f, dailyPrice: Number(e.target.value) }))}
                    className="input-base"
                    min={0}
                  />
                </div>
                <div>
                  <label className="label-base">默认押金 (¥)</label>
                  <input
                    type="number"
                    value={form.deposit}
                    onChange={(e) => setForm((f) => ({ ...f, deposit: Number(e.target.value) }))}
                    className="input-base"
                    min={0}
                  />
                </div>
              </div>

              {/* SKU List */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="label-base mb-0">SKU 规格</label>
                  <button onClick={addSku} className="text-sm text-forest-600 hover:text-forest-700 font-medium flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" />
                    添加规格
                  </button>
                </div>
                <div className="space-y-3">
                  {form.skus.map((sku, idx) => (
                    <div
                      key={idx}
                      className="bg-cream-50 rounded-xl p-4 border border-earthbrown-100"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-earthbrown-500 uppercase tracking-wider">
                          SKU #{idx + 1}
                        </span>
                        {form.skus.length > 1 && (
                          <button
                            onClick={() => removeSku(idx)}
                            className="p-1 rounded hover:bg-red-50 text-earthbrown-400 hover:text-red-500 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-earthbrown-600 mb-1">规格名称</label>
                          <input
                            type="text"
                            value={sku.specName}
                            onChange={(e) => updateSku(idx, 'specName', e.target.value)}
                            className="input-base text-sm py-2"
                            placeholder="如：S码、标准版"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-earthbrown-600 mb-1">库存数量</label>
                          <input
                            type="number"
                            value={sku.totalStock}
                            onChange={(e) => updateSku(idx, 'totalStock', Number(e.target.value))}
                            className="input-base text-sm py-2"
                            min={0}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-earthbrown-600 mb-1">日租价 (¥)</label>
                          <input
                            type="number"
                            value={sku.dailyPrice}
                            onChange={(e) => updateSku(idx, 'dailyPrice', Number(e.target.value))}
                            className="input-base text-sm py-2"
                            min={0}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-earthbrown-600 mb-1">押金 (¥)</label>
                          <input
                            type="number"
                            value={sku.deposit}
                            onChange={(e) => updateSku(idx, 'deposit', Number(e.target.value))}
                            className="input-base text-sm py-2"
                            min={0}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 bg-white rounded-b-2xl z-10 px-6 py-4 border-t border-earthbrown-100 flex justify-end gap-3">
              <button onClick={() => setShowForm(false)} className="btn-secondary text-sm">
                取消
              </button>
              <button onClick={handleFormSubmit} disabled={submitting} className="btn-primary text-sm">
                {submitting ? '提交中...' : formMode === 'create' ? '创建装备' : '保存修改'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Damage Report Modal */}
      {showDamage && damageEquipment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowDamage(false)} />
          <div className="relative bg-white rounded-2xl shadow-card-hover w-full max-w-md">
            <div className="px-6 py-5 border-b border-earthbrown-100 flex items-center justify-between">
              <h2 className="text-lg font-bold text-earthbrown-800">损坏报告</h2>
              <button onClick={() => setShowDamage(false)} className="p-1.5 rounded-lg hover:bg-earthbrown-50">
                <X className="w-5 h-5 text-earthbrown-500" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-5">
              <div className="bg-warmorange-50 rounded-xl p-4 border border-warmorange-100">
                <p className="text-sm text-warmorange-700">
                  装备：<span className="font-semibold">{damageEquipment.name}</span>
                </p>
              </div>

              <div>
                <label className="label-base">选择 SKU</label>
                <select
                  value={damageForm.skuId}
                  onChange={(e) => setDamageForm((f) => ({ ...f, skuId: Number(e.target.value) }))}
                  className="input-base"
                >
                  <option value="">选择规格</option>
                  {damageEquipment.skus?.map((s: EquipmentSKUWithStatus) => (
                    <option key={s.id} value={s.id}>
                      {s.specName} - ¥{s.dailyPrice}/天 (押金¥{s.deposit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label-base">损坏等级</label>
                <div className="relative">
                  <select
                    value={damageForm.level}
                    onChange={(e) => setDamageForm((f) => ({ ...f, level: e.target.value as DamageLevel }))}
                    className="input-base pr-10"
                  >
                    {Object.entries(DamageLevelLabels).map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earthbrown-400 pointer-events-none" />
                </div>
              </div>

              {damageForm.level !== DamageLevel.NONE && damageForm.skuId && (
                <div className="bg-red-50 rounded-xl p-4 border border-red-100">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-red-700">预估赔偿金额</span>
                    <span className="text-lg font-bold text-red-700">¥{calcCompensation()}</span>
                  </div>
                  <p className="text-xs text-red-500 mt-1">
                    基于押金 ¥{damageEquipment.skus?.find((s) => s.id === damageForm.skuId)?.deposit ?? 0} × {Math.round(DamageLevelCompensationRates[damageForm.level] * 100)}%
                  </p>
                </div>
              )}

              <div>
                <label className="label-base">描述</label>
                <textarea
                  value={damageForm.description}
                  onChange={(e) => setDamageForm((f) => ({ ...f, description: e.target.value }))}
                  className="input-base min-h-[80px] resize-y"
                  placeholder="描述损坏情况..."
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-earthbrown-100 flex justify-end gap-3">
              <button onClick={() => setShowDamage(false)} className="btn-secondary text-sm">
                取消
              </button>
              <button onClick={handleDamageSubmit} disabled={damageSubmitting} className="btn-warmorange text-sm">
                {damageSubmitting ? '提交中...' : '提交报告'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
