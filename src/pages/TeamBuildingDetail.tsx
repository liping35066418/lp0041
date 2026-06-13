import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Mountain,
  Calendar,
  Users,
  Clock,
  MapPin,
  Plus,
  Minus,
  AlertCircle,
  CheckCircle,
  Star,
  User,
  Phone,
  CreditCard,
  TrendingUp,
} from 'lucide-react'
import { teamApi } from '@/lib/api'
import type {
  TeamRoute,
  TeamActivity,
  Participant,
} from '@/types'
import { ActivityStatusLabels as StatusLabels, ActivityStatusColors as StatusColors, DifficultyLabels as DiffLabels } from '@/types'
import { useAuthStore, useToastStore } from '@/store'
import Skeleton from '@/components/Skeleton'
import { cn } from '@/lib/utils'

const difficultyColor: Record<number, string> = {
  1: 'bg-green-100 text-green-700',
  2: 'bg-emerald-100 text-emerald-700',
  3: 'bg-warmorange-100 text-warmorange-700',
  4: 'bg-red-100 text-red-700',
  5: 'bg-purple-100 text-purple-700',
}

const emptyParticipant: Participant = {
  name: '',
  idCard: '',
  phone: '',
  emergencyContact: '',
}

export default function TeamBuildingDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuthStore()
  const { showToast } = useToastStore()

  const [activity, setActivity] = useState<TeamActivity & { route?: TeamRoute } | null>(null)
  const [loading, setLoading] = useState(true)
  const [enrolling, setEnrolling] = useState(false)

  const [contactName, setContactName] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [participants, setParticipants] = useState<Participant[]>([{ ...emptyParticipant }])
  const [couponCode, setCouponCode] = useState('')

  const activityId = Number(id)

  useEffect(() => {
    if (!activityId) return
    setLoading(true)
    teamApi
      .getActivity(activityId)
      .then((res) => {
        if (res.success) setActivity(res.data)
      })
      .finally(() => setLoading(false))
  }, [activityId])

  const route = activity?.route
  const progress = activity
    ? Math.min(100, (activity.enrolledCount / activity.minPeople) * 100)
    : 0
  const willForm = activity ? activity.enrolledCount >= activity.minPeople : false
  const isRecruiting = activity?.status === 'recruiting'
  const canEnroll = isRecruiting && isAuthenticated
  const isFull = activity ? activity.enrolledCount >= activity.maxPeople : false

  const addParticipant = () => {
    if (participants.length >= (activity?.maxPeople || 50)) return
    setParticipants([...participants, { ...emptyParticipant }])
  }

  const removeParticipant = (index: number) => {
    if (participants.length <= 1) return
    setParticipants(participants.filter((_, i) => i !== index))
  }

  const updateParticipant = (index: number, field: keyof Participant, value: string) => {
    setParticipants(
      participants.map((p, i) => (i === index ? { ...p, [field]: value } : p)),
    )
  }

  const handleEnroll = async () => {
    if (!contactName.trim() || !contactPhone.trim()) {
      showToast('warning', '请填写联系人姓名和手机号')
      return
    }

    const invalidParticipant = participants.find(
      (p) => !p.name.trim() || !p.idCard.trim() || !p.phone.trim(),
    )
    if (invalidParticipant) {
      showToast('warning', '请完整填写所有参与者的姓名、身份证和手机号')
      return
    }

    setEnrolling(true)
    try {
      const res = await teamApi.enrollActivity(activityId, {
        contactName: contactName.trim(),
        contactPhone: contactPhone.trim(),
        participants,
        couponCode: couponCode.trim() || undefined,
      })
      if (res.success) {
        showToast('success', '报名成功！即将跳转到订单页面')
        navigate('/user/orders')
      }
    } catch (err: any) {
      showToast('error', err.message || '报名失败，请稍后重试')
    } finally {
      setEnrolling(false)
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto py-8 lg:py-12">
        <Skeleton variant="lg" className="mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <Skeleton variant="card" className="!aspect-[16/9]" />
            <Skeleton variant="md" />
            <Skeleton variant="text" />
            <Skeleton variant="text" className="w-3/4" />
          </div>
          <div className="space-y-4">
            <Skeleton variant="card" className="h-64" />
            <Skeleton variant="card" className="h-48" />
          </div>
        </div>
      </div>
    )
  }

  if (!activity) {
    return (
      <div className="container mx-auto py-24 text-center">
        <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-earthbrown-50 flex items-center justify-center">
          <AlertCircle className="w-10 h-10 text-earthbrown-300" />
        </div>
        <h3 className="text-xl font-semibold text-earthbrown-700 mb-2">活动未找到</h3>
        <p className="text-earthbrown-500 mb-6">该团建活动不存在或已下架</p>
        <Link to="/team-building" className="btn-primary inline-flex">
          返回活动列表
        </Link>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-8 lg:py-12">
      <div className="flex items-center gap-2 text-sm text-earthbrown-500 mb-6">
        <Link to="/" className="hover:text-forest-600 transition-colors">首页</Link>
        <span>/</span>
        <Link to="/team-building" className="hover:text-forest-600 transition-colors">团建活动</Link>
        <span>/</span>
        <span className="text-earthbrown-700 font-medium">{route?.name || '活动详情'}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {/* Hero */}
          <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-forest-200 to-earthbrown-200 aspect-[16/9]">
            <img
              src={`https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=${encodeURIComponent(
                `mountain hiking trekking ${route?.name || 'outdoor'} beautiful landscape, dramatic lighting, high quality photography`,
              )}&image_size=landscape_16_9`}
              alt={route?.name || '团建活动'}
              className="w-full h-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none'
                e.currentTarget.parentElement!.querySelector('.fallback')?.classList.remove('hidden')
              }}
            />
            <div className="fallback hidden absolute inset-0 flex items-center justify-center bg-forest-600">
              <Mountain className="w-24 h-24 text-white/30" />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6">
              <div className="flex items-center gap-3 mb-3">
                <span className={cn('px-3 py-1 rounded-full text-xs font-bold', StatusColors[activity.status])}>
                  {StatusLabels[activity.status]}
                </span>
                {route && (
                  <span className={cn('px-3 py-1 rounded-full text-xs font-bold', difficultyColor[route.difficulty] || 'bg-gray-100 text-gray-700')}>
                    {DiffLabels[route.difficulty] || `${route.difficulty}级`}
                  </span>
                )}
              </div>
              <h1 className="font-serif text-2xl lg:text-3xl font-bold text-white">
                {route?.name || `团建活动 #${activity.id}`}
              </h1>
            </div>
          </div>

          {/* Route Info */}
          <div className="bg-white rounded-2xl shadow-card p-6">
            <h2 className="text-lg font-bold text-earthbrown-800 mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-forest-600" />
              路线信息
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
              <div className="bg-forest-50 rounded-xl p-3 text-center">
                <Mountain className="w-5 h-5 text-forest-600 mx-auto mb-1" />
                <div className="text-xs text-earthbrown-500">难度等级</div>
                <div className="font-semibold text-earthbrown-800 text-sm">
                  {DiffLabels[route?.difficulty || 1]}
                </div>
              </div>
              <div className="bg-warmorange-50 rounded-xl p-3 text-center">
                <Clock className="w-5 h-5 text-warmorange-600 mx-auto mb-1" />
                <div className="text-xs text-earthbrown-500">行程天数</div>
                <div className="font-semibold text-earthbrown-800 text-sm">{route?.days || 2}天</div>
              </div>
              <div className="bg-cream-100 rounded-xl p-3 text-center">
                <Users className="w-5 h-5 text-earthbrown-600 mx-auto mb-1" />
                <div className="text-xs text-earthbrown-500">成团人数</div>
                <div className="font-semibold text-earthbrown-800 text-sm">
                  {activity.minPeople}-{activity.maxPeople}人
                </div>
              </div>
              <div className="bg-forest-50 rounded-xl p-3 text-center">
                <Calendar className="w-5 h-5 text-forest-600 mx-auto mb-1" />
                <div className="text-xs text-earthbrown-500">出发日期</div>
                <div className="font-semibold text-earthbrown-800 text-sm">{activity.startDate}</div>
              </div>
            </div>

            {route?.description && (
              <p className="text-earthbrown-600 leading-relaxed mb-6">{route.description}</p>
            )}

            {/* Itinerary Timeline */}
            {route?.itinerary && route.itinerary.length > 0 && (
              <div>
                <h3 className="font-semibold text-earthbrown-800 mb-4 flex items-center gap-2">
                  <Star className="w-4 h-4 text-warmorange-500" />
                  行程安排
                </h3>
                <div className="relative pl-6">
                  <div className="absolute left-2 top-2 bottom-2 w-0.5 bg-gradient-to-b from-forest-400 via-warmorange-400 to-earthbrown-300" />
                  {route.itinerary.map((item, idx) => (
                    <div key={idx} className="relative mb-6 last:mb-0">
                      <div className={cn(
                        'absolute -left-4 top-1 w-4 h-4 rounded-full border-2 border-white shadow-md',
                        idx === 0 ? 'bg-forest-500' : idx === route.itinerary.length - 1 ? 'bg-warmorange-500' : 'bg-forest-300',
                      )} />
                      <div className="bg-earthbrown-50 rounded-xl p-4 ml-2">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="px-2 py-0.5 rounded-md bg-forest-600 text-white text-xs font-bold">
                            Day {item.day}
                          </span>
                          <span className="font-semibold text-earthbrown-800 text-sm">{item.title}</span>
                        </div>
                        <p className="text-earthbrown-600 text-sm leading-relaxed">{item.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Status & Progress */}
          <div className="bg-white rounded-2xl shadow-card p-6">
            <div className="flex items-center justify-between mb-4">
              <span className={cn('px-3 py-1.5 rounded-full text-sm font-bold', StatusColors[activity.status])}>
                {StatusLabels[activity.status]}
              </span>
              {isFull && (
                <span className="text-xs text-red-500 font-medium">已满员</span>
              )}
            </div>

            <div className="mb-4">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="text-earthbrown-500 flex items-center gap-1">
                  <Users className="w-4 h-4" />
                  报名进度
                </span>
                <span className={cn('font-medium', willForm ? 'text-forest-600' : 'text-earthbrown-600')}>
                  {activity.enrolledCount}/{activity.minPeople}人
                  {willForm && ' · 已成团'}
                </span>
              </div>
              <div className="h-3 bg-earthbrown-100 rounded-full overflow-hidden">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-700',
                    willForm
                      ? 'bg-gradient-to-r from-forest-500 to-forest-600'
                      : 'bg-gradient-to-r from-warmorange-400 to-warmorange-500',
                  )}
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-earthbrown-400 mt-1">
                <span>最少 {activity.minPeople} 人成团</span>
                <span>最多 {activity.maxPeople} 人</span>
              </div>
            </div>

            <div className="flex items-baseline gap-1 mb-2">
              <span className="text-3xl font-bold text-warmorange-600">¥{route?.basePrice || 0}</span>
              <span className="text-sm text-earthbrown-500">/人</span>
            </div>

            <div className="flex items-center gap-3 text-xs text-earthbrown-500 mb-4">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {activity.startDate} ~ {activity.endDate}
              </span>
            </div>
            <div className="flex items-center gap-1 text-xs text-earthbrown-400">
              <Clock className="w-3.5 h-3.5" />
              报名截止 {activity.deadline || '待定'}
            </div>
          </div>

          {/* Enrollment Form */}
          {canEnroll && !isFull && (
            <div className="bg-white rounded-2xl shadow-card p-6">
              <h3 className="text-lg font-bold text-earthbrown-800 mb-4 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-warmorange-600" />
                报名信息
              </h3>

              <div className="space-y-4">
                <div>
                  <label className="label-base flex items-center gap-1">
                    <User className="w-3.5 h-3.5" />
                    联系人姓名 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="请输入联系人姓名"
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="label-base flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" />
                    联系人手机号 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="请输入手机号"
                    className="input-base"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="label-base">参与者信息 <span className="text-red-500">*</span></label>
                    <button
                      onClick={addParticipant}
                      className="flex items-center gap-1 text-xs font-medium text-forest-600 hover:text-forest-700 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      添加参与者
                    </button>
                  </div>

                  <div className="space-y-4">
                    {participants.map((p, idx) => (
                      <div
                        key={idx}
                        className="bg-earthbrown-50 rounded-xl p-4 relative"
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-semibold text-earthbrown-700">
                            参与者 {idx + 1}
                          </span>
                          {participants.length > 1 && (
                            <button
                              onClick={() => removeParticipant(idx)}
                              className="flex items-center gap-0.5 text-xs text-red-400 hover:text-red-600 transition-colors"
                            >
                              <Minus className="w-3 h-3" />
                              移除
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-xs text-earthbrown-500 mb-1 block">姓名</label>
                            <input
                              type="text"
                              value={p.name}
                              onChange={(e) => updateParticipant(idx, 'name', e.target.value)}
                              placeholder="姓名"
                              className="input-base text-sm"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-earthbrown-500 mb-1 block">身份证号</label>
                            <input
                              type="text"
                              value={p.idCard}
                              onChange={(e) => updateParticipant(idx, 'idCard', e.target.value)}
                              placeholder="身份证号"
                              className="input-base text-sm"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-earthbrown-500 mb-1 block">手机号</label>
                            <input
                              type="tel"
                              value={p.phone}
                              onChange={(e) => updateParticipant(idx, 'phone', e.target.value)}
                              placeholder="手机号"
                              className="input-base text-sm"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-earthbrown-500 mb-1 block">紧急联系人</label>
                            <input
                              type="text"
                              value={p.emergencyContact}
                              onChange={(e) => updateParticipant(idx, 'emergencyContact', e.target.value)}
                              placeholder="紧急联系人"
                              className="input-base text-sm"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="label-base">优惠码（选填）</label>
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder="输入优惠码"
                    className="input-base"
                  />
                </div>

                <div className="pt-2 border-t border-earthbrown-100">
                  <div className="flex items-baseline justify-between mb-4">
                    <span className="text-sm text-earthbrown-500">
                      {participants.length}人 × ¥{route?.basePrice || 0}
                    </span>
                    <span className="text-xl font-bold text-warmorange-600">
                      ¥{(participants.length * (route?.basePrice || 0)).toLocaleString()}
                    </span>
                  </div>

                  <button
                    onClick={handleEnroll}
                    disabled={enrolling}
                    className={cn(
                      'w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-semibold text-white transition-all',
                      enrolling
                        ? 'bg-earthbrown-300 cursor-not-allowed'
                        : 'bg-gradient-to-r from-forest-600 to-forest-700 hover:from-forest-700 hover:to-forest-800 shadow-lg shadow-forest-600/30 hover:shadow-xl hover:shadow-forest-600/40',
                    )}
                  >
                    {enrolling ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        提交中...
                      </>
                    ) : (
                      <>
                        <TrendingUp className="w-5 h-5" />
                        报名并支付
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Not logged in prompt */}
          {isRecruiting && !isAuthenticated && !isFull && (
            <div className="bg-white rounded-2xl shadow-card p-6 text-center">
              <AlertCircle className="w-10 h-10 text-warmorange-500 mx-auto mb-3" />
              <p className="text-earthbrown-600 mb-4 text-sm">登录后即可报名参加团建活动</p>
              <Link
                to="/login"
                className="btn-primary inline-flex items-center gap-2"
              >
                <User className="w-4 h-4" />
                立即登录
              </Link>
            </div>
          )}

          {/* Not recruiting */}
          {!isRecruiting && !isFull && activity && (
            <div className="bg-white rounded-2xl shadow-card p-6 text-center">
              <CheckCircle className="w-10 h-10 text-forest-500 mx-auto mb-3" />
              <p className="text-earthbrown-600 text-sm">
                该活动{StatusLabels[activity.status]}，暂不可报名
              </p>
            </div>
          )}

          {/* Full */}
          {isFull && (
            <div className="bg-white rounded-2xl shadow-card p-6 text-center">
              <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
              <p className="text-earthbrown-600 text-sm">该活动已满员，暂不可报名</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
