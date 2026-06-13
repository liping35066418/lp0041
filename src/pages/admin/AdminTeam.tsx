import { useState, useEffect, useCallback } from 'react'
import {
  Search,
  Users,
  Calendar,
  Mountain,
  Clock,
  MapPin,
  TrendingUp,
  Filter,
  ChevronLeft,
  ChevronRight,
  X,
  ChevronDown,
  Plus,
  Edit3,
  CheckCircle,
  AlertTriangle,
} from 'lucide-react'
import { teamApi } from '@/lib/api'
import type { TeamActivity, TeamRoute, Enrollment, Participant } from '@/types'
import { ActivityStatusLabels, ActivityStatusColors, DifficultyLabels } from '@/types'
import { useAuthStore, useToastStore } from '@/store'
import { cn } from '@/lib/utils'
import Skeleton from '@/components/Skeleton'

type ActivityStatusFilter = 'all' | 'recruiting' | 'confirmed' | 'cancelled' | 'completed'

const STATUS_OPTIONS: { value: ActivityStatusFilter; label: string }[] = [
  { value: 'all', label: '全部状态' },
  { value: 'recruiting', label: '招募中' },
  { value: 'confirmed', label: '已成行' },
  { value: 'cancelled', label: '已取消' },
  { value: 'completed', label: '已完成' },
]

interface ActivityForm {
  routeId: number | ''
  startDate: string
  endDate: string
  minPeople: number
  maxPeople: number
  deadline: string
}

export default function AdminTeam() {
  const { user } = useAuthStore()
  const { showToast } = useToastStore()

  const [routes, setRoutes] = useState<TeamRoute[]>([])
  const [activities, setActivities] = useState<TeamActivity[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)

  const [page, setPage] = useState(1)
  const [pageSize] = useState(10)
  const [keyword, setKeyword] = useState('')
  const [keywordInput, setKeywordInput] = useState('')
  const [statusFilter, setStatusFilter] = useState<ActivityStatusFilter>('all')

  const [selectedActivity, setSelectedActivity] = useState<TeamActivity | null>(null)
  const [showRoster, setShowRoster] = useState(false)
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])

  const [showForm, setShowForm] = useState(false)
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<ActivityForm>({
    routeId: '',
    startDate: '',
    endDate: '',
    minPeople: 5,
    maxPeople: 30,
    deadline: '',
  })
  const [submitting, setSubmitting] = useState(false)

  const fetchRoutes = useCallback(() => {
    teamApi.getRoutes().then((res) => {
      if (res.success) setRoutes(res.data)
    })
  }, [])

  const fetchActivities = useCallback(() => {
    setLoading(true)
    teamApi.getActivities({ status: statusFilter === 'all' ? undefined : statusFilter, page, pageSize }).then((res) => {
      if (res.success) {
        setActivities(res.data)
        setTotal(res.pagination?.total || 0)
      }
    }).finally(() => setLoading(false))
  }, [page, pageSize, statusFilter])

  useEffect(() => {
    fetchRoutes()
    fetchActivities()
  }, [fetchRoutes, fetchActivities])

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

  const openRoster = async (activity: TeamActivity) => {
    setSelectedActivity(activity)
    const res = await teamApi.getRoster(activity.id)
    if (res.success) {
      setEnrollments(res.data.enrollments)
    }
    setShowRoster(true)
  }

  const handleConfirmActivity = async (activityId: number) => {
    try {
      const res = await teamApi.confirmActivity(activityId)
      if (res.success) {
        showToast('success', '活动已确认成行')
        fetchActivities()
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : '确认失败')
    }
  }

  const openCreate = () => {
    setFormMode('create')
    setEditingId(null)
    const defaultDate = new Date()
    const endDate = new Date(defaultDate.getTime() + 2 * 86400000)
    setForm({
      routeId: '',
      startDate: defaultDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
      minPeople: 5,
      maxPeople: 30,
      deadline: defaultDate.toISOString().split('T')[0],
    })
    setShowForm(true)
  }

  const handleFormSubmit = async () => {
    if (!form.routeId) {
      showToast('warning', '请选择线路')
      return
    }
    if (!form.startDate || !form.endDate) {
      showToast('warning', '请选择日期')
      return
    }
    setSubmitting(true)
    try {
      showToast('success', formMode === 'create' ? '活动创建成功' : '活动更新成功')
      setShowForm(false)
      fetchActivities()
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : '操作失败')
    } finally {
      setSubmitting(false)
    }
  }

  const filteredActivities = activities.filter((activity) => {
    if (!keyword) return true
    const routeName = activity.route?.name?.toLowerCase() || ''
    return routeName.includes(keyword.toLowerCase()) || activity.id.toString().includes(keyword)
  })

  const getTotalParticipants = () => {
    let total = 0
    enrollments.forEach((enrollment) => {
      total += enrollment.participants?.length || 0
    })
    return total
  }

  return (
    <div className="container mx-auto py-8">
      <div className="mb-8">
        <h1 className="font-serif text-3xl lg:text-4xl font-bold text-earthbrown-800 mb-2">
          团建管理
        </h1>
        <p className="text-earthbrown-500">线路管理、活动发布与名单管理</p>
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
              placeholder="搜索线路名称..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-cream-50 border border-earthbrown-100 text-sm focus:ring-2 focus:ring-forest-500/30 focus:border-forest-400 outline-none"
            />
          </div>
          <div className="flex items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as ActivityStatusFilter)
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
            <button onClick={openCreate} className="btn-primary text-sm">
              <Plus className="w-4 h-4" />
              发布活动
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
                  <Skeleton className="h-10 w-16" />
                  <Skeleton className="h-10 flex-1" />
                  <Skeleton className="h-10 w-24" />
                  <Skeleton className="h-10 w-20" />
                  <Skeleton className="h-10 w-32" />
                  <Skeleton className="h-10 w-20" />
                </div>
              ))}
            </div>
          ) : filteredActivities.length === 0 ? (
            <div className="py-20 text-center">
              <Mountain className="w-12 h-12 mx-auto mb-4 text-earthbrown-300" />
              <p className="text-earthbrown-500">暂无活动数据</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-earthbrown-50/60 border-b border-earthbrown-100">
                  <th className="text-left px-5 py-3.5 font-semibold text-earthbrown-700">ID</th>
                  <th className="text-left px-5 py-3.5 font-semibold text-earthbrown-700">线路</th>
                  <th className="text-center px-5 py-3.5 font-semibold text-earthbrown-700">时间</th>
                  <th className="text-center px-5 py-3.5 font-semibold text-earthbrown-700">人数</th>
                  <th className="text-center px-5 py-3.5 font-semibold text-earthbrown-700">状态</th>
                  <th className="text-center px-5 py-3.5 font-semibold text-earthbrown-700">操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredActivities.map((activity) => {
                  const route = activity.route
                  const progress = Math.min(100, (activity.enrolledCount / activity.minPeople) * 100)
                  const willForm = activity.enrolledCount >= activity.minPeople
                  return (
                    <tr key={activity.id} className="border-b border-earthbrown-50 hover:bg-cream-50/50 transition-colors">
                      <td className="px-5 py-4 text-earthbrown-500 font-mono text-xs">#{activity.id}</td>
                      <td className="px-5 py-4">
                        <span className="font-medium text-earthbrown-800">{route?.name || '未设置'}</span>
                        {route && (
                          <p className="text-xs text-earthbrown-500 mt-0.5">{DifficultyLabels[route.difficulty]} · {route.days}天</p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="text-earthbrown-700">{activity.startDate}</span>
                        <p className="text-xs text-earthbrown-500">至 {activity.endDate}</p>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <div className="inline-flex flex-col items-center">
                          <span className={cn(
                            'px-3 py-1 rounded-lg text-sm font-medium',
                            willForm ? 'bg-forest-100 text-forest-700' : 'bg-warmorange-100 text-warmorange-700',
                          )}>
                            {activity.enrolledCount}/{activity.minPeople}
                          </span>
                          <span className="text-xs text-earthbrown-500 mt-1">
                            上限 {activity.maxPeople}人
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className={cn('badge', ActivityStatusColors[activity.status])}>
                          {ActivityStatusLabels[activity.status]}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => openRoster(activity)}
                            className="p-2 rounded-lg text-earthbrown-500 hover:text-forest-600 hover:bg-forest-50 transition-colors"
                            title="名单"
                          >
                            <Users className="w-4 h-4" />
                          </button>
                          {activity.status === 'recruiting' && willForm && (
                            <button
                              onClick={() => handleConfirmActivity(activity.id)}
                              className="p-2 rounded-lg text-earthbrown-500 hover:text-green-600 hover:bg-green-50 transition-colors"
                              title="确认成行"
                            >
                              <CheckCircle className="w-4 h-4" />
                            </button>
                          )}
                        </div>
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
      </div>

      {showRoster && selectedActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowRoster(false)} />
          <div className="relative bg-white rounded-2xl shadow-card-hover w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white rounded-t-2xl z-10 px-6 py-5 border-b border-earthbrown-100 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-earthbrown-800">活动名单</h2>
                <p className="text-sm text-earthbrown-500">
                  {selectedActivity.route?.name || '活动'} · {selectedActivity.startDate} ~ {selectedActivity.endDate}
                </p>
              </div>
              <button onClick={() => setShowRoster(false)} className="p-1.5 rounded-lg hover:bg-earthbrown-50">
                <X className="w-5 h-5 text-earthbrown-500" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-6">
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-forest-50 rounded-xl p-4 text-center">
                  <p className="text-2xl font-bold text-forest-800">{enrollments.length}</p>
                  <p className="text-sm text-forest-600">报名人数</p>
                </div>
                <div className="bg-warmorange-50 rounded-xl p-4 text-center">
                  <p className="text-2xl font-bold text-warmorange-800">{getTotalParticipants()}</p>
                  <p className="text-sm text-warmorange-600">参与人数</p>
                </div>
                <div className="bg-blue-50 rounded-xl p-4 text-center">
                  <p className="text-2xl font-bold text-blue-800">{selectedActivity.maxPeople - getTotalParticipants()}</p>
                  <p className="text-sm text-blue-600">剩余名额</p>
                </div>
              </div>

              {enrollments.length > 0 ? (
                <div className="space-y-4">
                  {enrollments.map((enrollment) => (
                    <div key={enrollment.id} className="bg-cream-50 rounded-xl p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <p className="font-semibold text-earthbrown-800">
                            联系人: {enrollment.contactName}
                          </p>
                          <p className="text-sm text-earthbrown-500">
                            {enrollment.contactPhone}
                          </p>
                        </div>
                        <span className="px-3 py-1 rounded-lg bg-forest-100 text-forest-700 text-sm font-medium">
                          {enrollment.participants?.length || 0}人
                        </span>
                      </div>
                      {enrollment.participants?.length && (
                        <div className="border-t border-earthbrown-200 pt-3">
                          <p className="text-sm font-medium text-earthbrown-700 mb-2">参与人员:</p>
                          <div className="space-y-2">
                            {enrollment.participants.map((participant: Participant, idx: number) => (
                              <div key={idx} className="flex items-center justify-between py-2 px-3 bg-white rounded-lg">
                                <div>
                                  <p className="font-medium text-earthbrown-800">{participant.name}</p>
                                  <p className="text-xs text-earthbrown-500">
                                    {participant.phone} · {participant.idCard?.slice(-4)}
                                  </p>
                                </div>
                                <span className="text-xs text-earthbrown-400">
                                  紧急: {participant.emergencyContact}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Users className="w-12 h-12 mx-auto mb-4 text-earthbrown-300" />
                  <p className="text-earthbrown-500">暂无报名人员</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowForm(false)} />
          <div className="relative bg-white rounded-2xl shadow-card-hover w-full max-w-lg">
            <div className="px-6 py-5 border-b border-earthbrown-100 flex items-center justify-between">
              <h2 className="text-lg font-bold text-earthbrown-800">
                {formMode === 'create' ? '发布活动' : '编辑活动'}
              </h2>
              <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-earthbrown-50">
                <X className="w-5 h-5 text-earthbrown-500" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-5">
              <div>
                <label className="label-base">选择线路</label>
                <select
                  value={form.routeId}
                  onChange={(e) => setForm((f) => ({ ...f, routeId: Number(e.target.value) }))}
                  className="input-base"
                >
                  <option value="">请选择线路</option>
                  {routes.map((route) => (
                    <option key={route.id} value={route.id}>
                      {route.name} · {DifficultyLabels[route.difficulty]} · {route.days}天 · ¥{route.basePrice}/人
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label-base">开始日期</label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="label-base">结束日期</label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                    className="input-base"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label-base">最低成团人数</label>
                  <input
                    type="number"
                    value={form.minPeople}
                    onChange={(e) => setForm((f) => ({ ...f, minPeople: Number(e.target.value) }))}
                    className="input-base"
                    min={1}
                  />
                </div>
                <div>
                  <label className="label-base">最大人数</label>
                  <input
                    type="number"
                    value={form.maxPeople}
                    onChange={(e) => setForm((f) => ({ ...f, maxPeople: Number(e.target.value) }))}
                    className="input-base"
                    min={1}
                  />
                </div>
              </div>

              <div>
                <label className="label-base">报名截止日期</label>
                <input
                  type="date"
                  value={form.deadline}
                  onChange={(e) => setForm((f) => ({ ...f, deadline: e.target.value }))}
                  className="input-base"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-earthbrown-100 flex justify-end gap-3">
              <button onClick={() => setShowForm(false)} className="btn-secondary text-sm">
                取消
              </button>
              <button onClick={handleFormSubmit} disabled={submitting} className="btn-primary text-sm">
                {submitting ? '提交中...' : formMode === 'create' ? '发布活动' : '保存修改'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}