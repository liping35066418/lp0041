import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  User,
  Phone,
  Mail,
  Building,
  Calendar,
  Settings,
  LogOut,
  ChevronRight,
  Edit3,
  Shield,
  CreditCard,
  Bell,
  HelpCircle,
} from 'lucide-react'
import { authApi } from '@/lib/api'
import { useAuthStore, useToastStore } from '@/store'
import type { User as UserType } from '@/types'
import { cn } from '@/lib/utils'
import Skeleton from '@/components/Skeleton'

export default function UserProfile() {
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const { showToast } = useToastStore()

  const [userData, setUserData] = useState<UserType | null>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [nickname, setNickname] = useState('')

  useEffect(() => {
    if (user) {
      setUserData(user)
      setNickname(user.nickname)
      setLoading(false)
    } else {
      authApi.me().then((res) => {
        if (res.success) {
          setUserData(res.data.user)
          setNickname(res.data.user.nickname)
        }
        setLoading(false)
      }).catch(() => {
        setLoading(false)
        navigate('/login')
      })
    }
  }, [user, navigate])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleSave = () => {
    if (!nickname.trim()) {
      showToast('warning', '请输入昵称')
      return
    }
    showToast('success', '昵称已更新')
    setEditing(false)
  }

  const menuItems = [
    { icon: CreditCard, label: '我的订单', path: '/user/orders', badge: null },
    { icon: Shield, label: '我的押金', path: '/user/deposits', badge: '¥150' },
    { icon: Bell, label: '消息通知', path: '/user/notifications', badge: '3' },
    { icon: HelpCircle, label: '帮助中心', path: '/user/help', badge: null },
    { icon: Settings, label: '账号设置', path: '/user/settings', badge: null },
  ]

  if (loading) {
    return (
      <div className="container mx-auto py-8">
        <div className="max-w-2xl mx-auto">
          <div className="bg-white rounded-2xl shadow-card p-8 mb-6">
            <div className="flex items-center gap-6">
              <Skeleton className="w-24 h-24 rounded-full" />
              <div className="flex-1">
                <Skeleton className="h-8 w-32 mb-2" />
                <Skeleton className="h-5 w-40 mb-2" />
                <Skeleton className="h-5 w-24" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow-card">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 p-4 border-b border-earthbrown-100 last:border-0">
                <Skeleton className="w-8 h-8 rounded-lg" />
                <Skeleton className="h-5 flex-1" />
                <Skeleton className="w-5 h-5" />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (!userData) {
    return null
  }

  return (
    <div className="container mx-auto py-8">
      <div className="max-w-2xl mx-auto">
        <div className="bg-gradient-to-br from-forest-600 to-forest-800 rounded-3xl shadow-card-hover p-8 mb-6 relative overflow-hidden">
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-0 right-0 w-64 h-64 bg-white rounded-full blur-3xl" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-warmorange-400 rounded-full blur-3xl" />
          </div>
          <div className="relative">
            <div className="flex items-center gap-6">
              <div className="w-24 h-24 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center border-4 border-white/30">
                <User className="w-12 h-12 text-white" />
              </div>
              <div className="flex-1">
                {editing ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      className="bg-white/20 backdrop-blur-sm border border-white/30 rounded-xl px-4 py-2 text-white placeholder-white/60 focus:outline-none focus:border-white"
                      placeholder="输入昵称"
                      autoFocus
                    />
                    <button onClick={handleSave} className="btn-primary text-sm">
                      保存
                    </button>
                    <button onClick={() => setEditing(false)} className="btn-secondary text-sm">
                      取消
                    </button>
                  </div>
                ) : (
                  <>
                    <h1 className="text-2xl font-bold text-white mb-1">{userData.nickname}</h1>
                    <button
                      onClick={() => setEditing(true)}
                      className="text-white/80 hover:text-white text-sm flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      编辑昵称
                    </button>
                  </>
                )}
                <div className="flex items-center gap-4 mt-3 text-white/80 text-sm">
                  <span className="flex items-center gap-1">
                    <Phone className="w-4 h-4" />
                    {userData.phone}
                  </span>
                  {userData.companyName && (
                    <span className="flex items-center gap-1">
                      <Building className="w-4 h-4" />
                      {userData.companyName}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-card overflow-hidden mb-6">
          {menuItems.map((item, idx) => (
            <button
              key={idx}
              onClick={() => navigate(item.path)}
              className="w-full flex items-center gap-4 p-4 hover:bg-cream-50 transition-colors border-b border-earthbrown-100 last:border-0"
            >
              <div className="w-10 h-10 rounded-xl bg-forest-50 flex items-center justify-center">
                <item.icon className="w-5 h-5 text-forest-600" />
              </div>
              <span className="flex-1 text-left font-medium text-earthbrown-800">{item.label}</span>
              {item.badge && (
                <span className="px-2.5 py-1 rounded-full bg-warmorange-100 text-warmorange-700 text-xs font-medium">
                  {item.badge}
                </span>
              )}
              <ChevronRight className="w-5 h-5 text-earthbrown-400" />
            </button>
          ))}
        </div>

        <div className="bg-white rounded-2xl shadow-card overflow-hidden">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-4 p-4 hover:bg-red-50 transition-colors text-red-600"
          >
            <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
              <LogOut className="w-5 h-5 text-red-500" />
            </div>
            <span className="flex-1 text-left font-medium">退出登录</span>
          </button>
        </div>

        <div className="mt-8 text-center text-sm text-earthbrown-500">
          <p>注册时间：{userData.createdAt.split('T')[0]}</p>
          <p className="mt-1">会员等级：普通会员</p>
        </div>
      </div>
    </div>
  )
}