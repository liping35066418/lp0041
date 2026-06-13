import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Mountain } from 'lucide-react'
import { teamApi } from '@/lib/api'
import type { TeamActivity, TeamRoute, ActivityStatus } from '@/types'
import ActivityCard from '@/components/ActivityCard'
import Skeleton from '@/components/Skeleton'
import { cn } from '@/lib/utils'

type StatusFilter = 'all' | ActivityStatus

const statusTabs: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: '全部活动' },
  { value: 'recruiting' as ActivityStatus, label: '招募中' },
  { value: 'confirmed' as ActivityStatus, label: '已成行' },
]

export default function TeamBuildingList() {
  const [activities, setActivities] = useState<TeamActivity[]>([])
  const [routes, setRoutes] = useState<TeamRoute[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<StatusFilter>('all')

  useEffect(() => {
    teamApi.getRoutes().then((res) => {
      if (res.success) setRoutes(res.data)
    })
  }, [])

  useEffect(() => {
    setLoading(true)
    teamApi
      .getActivities({
        status: activeTab === 'all' ? undefined : activeTab,
        page: 1,
        pageSize: 50,
      })
      .then((res) => {
        if (res.success) {
          const enriched = res.data.map((act) => ({
            ...act,
            route: act.route || routes.find((r) => r.id === act.routeId),
          }))
          setActivities(enriched)
        }
      })
      .finally(() => setLoading(false))
  }, [activeTab, routes])

  return (
    <div className="container mx-auto py-8 lg:py-12">
      <div className="mb-8">
        <div className="flex items-center gap-2 text-sm text-earthbrown-500 mb-3">
          <Link to="/" className="hover:text-forest-600 transition-colors">
            首页
          </Link>
          <span>/</span>
          <span className="text-earthbrown-700 font-medium">团建活动</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl lg:text-4xl font-bold text-earthbrown-800 mb-2">
              团建活动
            </h1>
            <p className="text-earthbrown-500">
              专业领队带队 · 装备全包 · 人均
              <span className="text-warmorange-600 font-semibold"> ¥399 </span>
              起
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-earthbrown-200 shadow-sm">
            {statusTabs.map((tab) => (
              <button
                key={tab.value}
                onClick={() => setActiveTab(tab.value)}
                className={cn(
                  'px-4 py-2 rounded-lg text-sm font-medium transition-all',
                  activeTab === tab.value
                    ? 'bg-gradient-to-r from-forest-600 to-forest-700 text-white shadow-md'
                    : 'text-earthbrown-600 hover:bg-earthbrown-50',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl overflow-hidden shadow-card">
              <Skeleton variant="card" className="!aspect-[16/10]" />
              <div className="p-4 space-y-3">
                <Skeleton variant="md" />
                <Skeleton variant="text" className="w-2/3" />
                <Skeleton variant="text" />
                <div className="flex justify-between pt-3 border-t border-earthbrown-100">
                  <Skeleton variant="sm" className="w-20" />
                  <Skeleton variant="sm" className="w-16" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : activities.length === 0 ? (
        <div className="py-24 text-center">
          <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-earthbrown-50 flex items-center justify-center">
            <Mountain className="w-10 h-10 text-earthbrown-300" />
          </div>
          <h3 className="text-xl font-semibold text-earthbrown-700 mb-2">暂无团建活动</h3>
          <p className="text-earthbrown-500 mb-6">
            {activeTab !== 'all' ? '试试切换其他筛选条件' : '近期将发布新的团建活动，敬请期待'}
          </p>
          {activeTab !== 'all' && (
            <button
              onClick={() => setActiveTab('all')}
              className="btn-primary inline-flex"
            >
              查看全部活动
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6">
          {activities.map((act) => (
            <ActivityCard key={act.id} activity={act} />
          ))}
        </div>
      )}
    </div>
  )
}
