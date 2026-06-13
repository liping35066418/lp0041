import { Link } from 'react-router-dom'
import {
  MapPin,
  Users,
  Calendar,
  Mountain,
  Clock,
  TrendingUp,
  AlertTriangle as DifficultyIcon,
} from 'lucide-react'
import type { TeamActivity } from '@/types'
import {
  ActivityStatusColors,
  ActivityStatusLabels,
  DifficultyLabels,
} from '@/types'
import { cn } from '@/lib/utils'

interface Props {
  activity: TeamActivity
  className?: string
}

export default function ActivityCard({ activity, className }: Props) {
  const route = activity.route
  const progress = Math.min(100, (activity.enrolledCount / activity.minPeople) * 100)
  const isFull = activity.enrolledCount >= activity.maxPeople
  const willForm = activity.enrolledCount >= activity.minPeople

  const difficultyColor: Record<number, string> = {
    1: 'bg-green-100 text-green-700',
    2: 'bg-emerald-100 text-emerald-700',
    3: 'bg-warmorange-100 text-warmorange-700',
    4: 'bg-red-100 text-red-700',
    5: 'bg-purple-100 text-purple-700',
  }

  const imageUrl = `https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=${encodeURIComponent(
    `mountain hiking trekking ${route?.name || 'outdoor'} beautiful landscape, dramatic lighting, high quality photography`,
  )}&image_size=landscape_16_9`

  return (
    <Link
      to={`/team-building/${activity.id}`}
      className={cn(
        'group relative bg-white rounded-2xl overflow-hidden shadow-card hover:shadow-card-hover transition-all duration-300 hover:-translate-y-1.5',
        className,
      )}
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-forest-200 to-earthbrown-200">
        <img
          src={imageUrl}
          alt={route?.name || '团建活动'}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
          onError={(e) => {
            e.currentTarget.style.display = 'none'
            e.currentTarget.parentElement!.querySelector('.fallback')?.classList.remove('hidden')
          }}
        />
        <div className="fallback hidden absolute inset-0 flex items-center justify-center">
          <Mountain className="w-20 h-20 text-white/30" />
        </div>

        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        <div className="absolute top-3 left-3 right-3 flex items-start justify-between">
          <span
            className={cn(
              'px-3 py-1 rounded-full text-xs font-bold backdrop-blur-sm shadow-lg',
              ActivityStatusColors[activity.status],
            )}
          >
            {ActivityStatusLabels[activity.status]}
          </span>
          {route && (
            <span
              className={cn(
                'px-3 py-1 rounded-full text-xs font-bold backdrop-blur-sm shadow-lg',
                difficultyColor[route.difficulty] || 'bg-gray-100 text-gray-700',
              )}
            >
              <span className="flex items-center gap-1">
                <DifficultyIcon className="w-3 h-3" />
                {DifficultyLabels[route.difficulty] || `${route.difficulty}级`}
              </span>
            </span>
          )}
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-4">
          <h3 className="text-white font-bold text-lg line-clamp-1 mb-1">
            {route?.name || `团建活动 #${activity.id}`}
          </h3>
          <div className="flex items-center gap-4 text-white/80 text-xs">
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              {activity.startDate}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {route?.days || '2'}天
            </span>
          </div>
        </div>
      </div>

      <div className="p-4">
        {route?.description && (
          <p className="text-sm text-earthbrown-600 line-clamp-2 mb-4 h-10">
            {route.description}
          </p>
        )}

        <div className="mb-4">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-earthbrown-500 flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              成团进度
            </span>
            <span className={cn(
              'font-medium',
              willForm ? 'text-forest-600' : 'text-earthbrown-600',
            )}>
              {activity.enrolledCount}/{activity.minPeople}人
              {willForm && ' · 已成团'}
            </span>
          </div>
          <div className="h-2 bg-earthbrown-100 rounded-full overflow-hidden">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-500',
                willForm
                  ? 'bg-gradient-to-r from-forest-500 to-forest-600'
                  : 'bg-gradient-to-r from-warmorange-400 to-warmorange-500',
              )}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="flex items-end justify-between">
          <div>
            <span className="text-xs text-earthbrown-500">人均起</span>
            <div className="flex items-baseline gap-0.5">
              <span className="text-xl font-bold text-warmorange-600">
                ¥{route?.basePrice || '0'}
              </span>
              <span className="text-xs text-earthbrown-500">/人</span>
            </div>
          </div>

          <div className={cn(
            'flex items-center gap-1.5 px-3 py-2 rounded-xl font-medium text-sm transition-all',
            isFull
              ? 'bg-gray-100 text-earthbrown-500'
              : 'bg-gradient-to-r from-forest-500 to-forest-700 text-white shadow-lg shadow-forest-500/20 group-hover:shadow-xl group-hover:shadow-forest-500/30',
          )}>
            <TrendingUp className="w-4 h-4" />
            {isFull ? '已满员' : '立即报名'}
          </div>
        </div>

        {isFull ? null : (
          <div className="mt-3 pt-3 border-t border-earthbrown-100 flex items-center justify-between text-xs text-earthbrown-500">
            <span className="flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              名额剩 {activity.maxPeople - activity.enrolledCount} 位
            </span>
            <span>截止 {activity.deadline?.slice(5, 10).replace('-', '/') || '待定'}</span>
          </div>
        )}
      </div>
    </Link>
  )
}
