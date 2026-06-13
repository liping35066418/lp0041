import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Mountain,
  Tent,
  Compass,
  Flame,
  ArrowRight,
  Sparkles,
  Shield,
  Clock,
  Users,
  Tent as TentIcon,
  Backpack,
  Footprints,
  Fish,
  Bike,
  Waves,
  Snowflake,
  Landmark,
  ChevronRight,
} from 'lucide-react'
import { equipmentApi, teamApi } from '@/lib/api'
import type { Equipment, EquipmentCategory, EquipmentSKUWithStatus, TeamActivity } from '@/types'
import EquipmentCard from '@/components/EquipmentCard'
import ActivityCard from '@/components/ActivityCard'
import Skeleton from '@/components/Skeleton'

export default function Home() {
  const [categories, setCategories] = useState<EquipmentCategory[]>([])
  const [hotEquipments, setHotEquipments] = useState<(Equipment & { skus?: EquipmentSKUWithStatus[] })[]>([])
  const [featuredActivities, setFeaturedActivities] = useState<TeamActivity[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const [catsRes, eqRes, actRes] = await Promise.all([
          equipmentApi.getCategories(),
          equipmentApi.getList({ page: 1, pageSize: 8 }),
          teamApi.getActivities({ page: 1, pageSize: 6 }),
        ])
        setCategories(catsRes.success ? catsRes.data.slice(0, 8) : [])
        setHotEquipments(
          eqRes.success
            ? eqRes.data
            : [],
        )
        setFeaturedActivities(actRes.success ? actRes.data : [])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const categoryIcons = [TentIcon, Backpack, Footprints, Fish, Bike, Waves, Snowflake, Landmark, Compass]

  const stats = [
    { icon: Users, label: '服务用户', value: '50,000+', suffix: '人次' },
    { icon: Shield, label: '装备保有', value: '10,000+', suffix: '件' },
    { icon: Clock, label: '平均响应', value: '15', suffix: '分钟' },
    { icon: Sparkles, label: '团建成功', value: '2,800+', suffix: '场' },
  ]

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-forest-700 via-forest-600 to-earthbrown-700">
          <img
            src={`https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=${encodeURIComponent(
              'panoramic mountain landscape with tent camp at sunrise, dramatic clouds, golden light, outdoor adventure, ultra high resolution',
            )}&image_size=landscape_16_9`}
            alt=""
            className="w-full h-full object-cover opacity-25 mix-blend-overlay"
          />
        </div>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(232,117,26,0.15),_transparent_60%)]" />

        <div className="relative container mx-auto py-20 lg:py-32">
          <div className="max-w-3xl animate-fade-in-up">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-white/90 text-sm mb-8">
              <Sparkles className="w-4 h-4 text-warmorange-400" />
              <span>春季上新 · 全部装备限时8折优惠</span>
            </div>

            <h1 className="font-serif text-4xl md:text-5xl lg:text-7xl font-bold text-white leading-tight mb-6">
              探索自然
              <br />
              <span className="bg-gradient-to-r from-warmorange-300 via-warmorange-400 to-amber-300 bg-clip-text text-transparent">
                从野游开始
              </span>
            </h1>

            <p className="text-lg md:text-xl text-white/80 mb-10 max-w-xl leading-relaxed">
              专业户外装备租赁 + 定制团建服务，为每一次出发保驾护航。
              品质装备、透明计价、1对1顾问，让你的冒险从容无忧。
            </p>

            <div className="flex flex-wrap gap-4">
              <Link
                to="/equipment"
                className="group inline-flex items-center gap-2 px-7 py-4 rounded-2xl bg-gradient-to-r from-warmorange-500 to-warmorange-600 text-white font-semibold text-lg shadow-2xl shadow-warmorange-500/40 hover:shadow-warmorange-500/60 hover:-translate-y-1 transition-all"
              >
                <Tent className="w-5 h-5" />
                租赁装备
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                to="/team-building"
                className="group inline-flex items-center gap-2 px-7 py-4 rounded-2xl bg-white/10 backdrop-blur-md border-2 border-white/25 text-white font-semibold text-lg hover:bg-white/15 hover:border-white/40 transition-all"
              >
                <Compass className="w-5 h-5" />
                定制团建
              </Link>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-16 lg:mt-24">
            {stats.map((s, i) => (
              <div
                key={i}
                className="bg-white/8 backdrop-blur-lg rounded-2xl p-5 lg:p-6 border border-white/15 hover:bg-white/12 transition-all animate-fade-in-up"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <s.icon className="w-6 h-6 text-warmorange-300 mb-3" />
                <div className="text-2xl lg:text-3xl font-bold text-white flex items-baseline gap-1">
                  {s.value}
                  <span className="text-sm text-white/70 font-normal">{s.suffix}</span>
                </div>
                <div className="text-sm text-white/60 mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="absolute -bottom-16 left-0 right-0 h-32 bg-gradient-to-b from-transparent via-cream-50/30 to-cream-50" />
      </section>

      {/* Categories */}
      <section className="py-16 -mt-4 relative z-10">
        <div className="container mx-auto">
          <div className="bg-white rounded-3xl shadow-card p-6 lg:p-10">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="font-serif text-2xl lg:text-3xl font-bold text-earthbrown-800 mb-1">
                  装备分类
                </h2>
                <p className="text-earthbrown-500 text-sm">按品类查找你需要的装备</p>
              </div>
              <Link
                to="/equipment"
                className="hidden md:inline-flex items-center gap-1 text-sm font-medium text-forest-600 hover:text-forest-700 transition-colors"
              >
                查看全部 <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 lg:gap-4">
              {loading
                ? Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="flex flex-col items-center gap-2 p-3 rounded-2xl">
                      <Skeleton variant="md" className="w-14 h-14 rounded-full !rounded-full" />
                      <Skeleton variant="sm" className="w-16" />
                    </div>
                  ))
                : categories.map((c, i) => {
                    const Icon = categoryIcons[i % categoryIcons.length]
                    return (
                      <Link
                        key={c.id}
                        to={`/equipment?categoryId=${c.id}`}
                        className="group flex flex-col items-center gap-2.5 p-4 lg:p-5 rounded-2xl hover:bg-forest-50 transition-all"
                      >
                        <div className="w-14 h-14 lg:w-16 lg:h-16 rounded-2xl bg-gradient-to-br from-forest-50 to-cream-100 flex items-center justify-center group-hover:from-forest-100 group-hover:to-forest-50 group-hover:scale-110 transition-all shadow-sm group-hover:shadow-md">
                          <Icon className="w-7 h-7 lg:w-8 lg:h-8 text-forest-600" />
                        </div>
                        <span className="text-sm font-medium text-earthbrown-700 group-hover:text-forest-700 text-center line-clamp-1">
                          {c.name}
                        </span>
                        {c.equipmentCount > 0 && (
                          <span className="text-xs text-earthbrown-400">{c.equipmentCount}款</span>
                        )}
                      </Link>
                    )
                  })}
            </div>
          </div>
        </div>
      </section>

      {/* Hot Equipments */}
      <section className="py-16">
        <div className="container mx-auto">
          <div className="flex items-end justify-between mb-10">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-warmorange-50 rounded-xl text-warmorange-600 text-xs font-semibold mb-3">
                <Flame className="w-3.5 h-3.5" />
                热门推荐
              </div>
              <h2 className="font-serif text-2xl lg:text-3xl font-bold text-earthbrown-800">
                人气装备 TOP 8
              </h2>
              <p className="text-earthbrown-500 mt-2 text-sm">
                专业驴友力荐 · 品质保障 · 随时可租
              </p>
            </div>
            <Link
              to="/equipment"
              className="hidden md:inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-earthbrown-50 text-earthbrown-700 font-medium text-sm hover:bg-earthbrown-100 transition-colors"
            >
              全部装备 <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 lg:gap-6">
            {loading
              ? Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-2xl overflow-hidden shadow-card">
                    <Skeleton variant="card" />
                    <div className="p-4 space-y-3">
                      <Skeleton variant="md" />
                      <Skeleton variant="text" className="w-2/3" />
                      <div className="flex justify-between pt-3 border-t border-earthbrown-100">
                        <Skeleton variant="sm" className="w-20" />
                        <Skeleton variant="sm" className="w-16" />
                      </div>
                    </div>
                  </div>
                ))
              : hotEquipments.map((eq) => <EquipmentCard key={eq.id} equipment={eq} />)}
          </div>
        </div>
      </section>

      {/* Banner */}
      <section className="py-8">
        <div className="container mx-auto">
          <Link
            to="/team-building"
            className="group block relative rounded-3xl overflow-hidden bg-gradient-to-br from-earthbrown-700 via-earthbrown-600 to-forest-700"
          >
            <div className="absolute inset-0">
              <img
                src={`https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=${encodeURIComponent(
                  'corporate team building outdoor hiking group, happy colleagues in nature, professional photography, wide angle',
                )}&image_size=landscape_16_9`}
                alt=""
                className="w-full h-full object-cover opacity-20"
              />
            </div>
            <div className="relative flex flex-col md:flex-row items-center justify-between gap-6 p-8 lg:p-12">
              <div>
                <h3 className="font-serif text-3xl lg:text-4xl font-bold text-white mb-3">
                  企业团建 · 一站式定制方案
                </h3>
                <p className="text-white/80 max-w-xl">
                  10+经典线路 · 专业领队带队 · 装备餐饮全包 · 可开发票
                  <br />
                  20人起成团，人均仅需 ¥399 起，立即咨询获取专属方案
                </p>
              </div>
              <div className="flex items-center gap-3 px-7 py-4 rounded-2xl bg-white text-earthbrown-800 font-semibold shadow-xl group-hover:bg-warmorange-50 transition-all">
                <Mountain className="w-5 h-5 text-forest-600" />
                咨询定制
                <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </Link>
        </div>
      </section>

      {/* Featured Activities */}
      <section className="py-16">
        <div className="container mx-auto">
          <div className="flex items-end justify-between mb-10">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-forest-50 rounded-xl text-forest-600 text-xs font-semibold mb-3">
                <Compass className="w-3.5 h-3.5" />
                成团推荐
              </div>
              <h2 className="font-serif text-2xl lg:text-3xl font-bold text-earthbrown-800">
                近期成团 · 精选线路
              </h2>
              <p className="text-earthbrown-500 mt-2 text-sm">
                已成团活动，加入即可出发，不用等团
              </p>
            </div>
            <Link
              to="/team-building"
              className="hidden md:inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-earthbrown-50 text-earthbrown-700 font-medium text-sm hover:bg-earthbrown-100 transition-colors"
            >
              全部活动 <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6">
            {loading
              ? Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-2xl overflow-hidden shadow-card">
                    <Skeleton variant="card" className="!aspect-[16/10]" />
                    <div className="p-4 space-y-3">
                      <Skeleton variant="md" />
                      <Skeleton variant="text" className="w-2/3" />
                      <Skeleton variant="text" />
                    </div>
                  </div>
                ))
              : featuredActivities.length > 0
              ? featuredActivities.map((act) => <ActivityCard key={act.id} activity={act} />)
              : Array.from({ length: 3 }).map((_, i) => {
                  const mock = {
                    id: i + 1,
                    routeId: i + 1,
                    enrolledCount: i % 2 ? 12 : 8,
                    minPeople: 8,
                    maxPeople: 20,
                    startDate: `2025-0${i + 3}-1${i}`,
                    endDate: `2025-0${i + 3}-1${i + 1}`,
                    deadline: `2025-0${i + 3}-0${i + 5}`,
                    status: 'confirmed' as const,
                    route: {
                      id: i + 1,
                      name: ['徽杭古道 2日徒步', '莫干山骑行团建', '千岛湖皮划艇露营'][i],
                      description:
                        '经典徒步线路，适合新人挑战，沿途风景优美，配有专业领队全程护航，提供全套装备和餐饮保障。',
                      difficulty: (i + 2) as 1 | 2 | 3 | 4 | 5,
                      days: 2,
                      basePrice: [399, 499, 599][i],
                      itinerary: [],
                      minGroupSize: 8,
                      maxGroupSize: 20,
                    },
                  } as TeamActivity
                  return <ActivityCard key={mock.id} activity={mock} />
                })}
          </div>
        </div>
      </section>
    </div>
  )
}
