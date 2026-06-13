import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Mountain } from 'lucide-react'
import { useAuthStore } from '@/store'
import { cn } from '@/lib/utils'

const heroImage = `https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=${encodeURIComponent('mountain landscape outdoor adventure camping')}&image_size=landscape_16_9`

interface FormErrors {
  phone?: string
  password?: string
  confirmPassword?: string
  nickname?: string
  general?: string
}

export default function Register() {
  const navigate = useNavigate()
  const { register, isLoading } = useAuthStore()

  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})

  const validate = () => {
    const newErrors: FormErrors = {}
    if (!phone.trim()) {
      newErrors.phone = '请输入手机号'
    } else if (phone.length < 5) {
      newErrors.phone = '手机号至少5个字符'
    }
    if (!password) {
      newErrors.password = '请输入密码'
    } else if (password.length < 6) {
      newErrors.password = '密码至少6个字符'
    }
    if (!confirmPassword) {
      newErrors.confirmPassword = '请确认密码'
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = '两次输入的密码不一致'
    }
    if (!nickname.trim()) {
      newErrors.nickname = '请输入昵称'
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const clearError = (field: keyof FormErrors) => {
    setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    try {
      await register({ phone, password, nickname, companyName: companyName.trim() || undefined })
      navigate('/')
    } catch (err: any) {
      setErrors({ general: err?.response?.data?.message || err?.message || '注册失败，请稍后重试' })
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Hero Section */}
      <div className="relative w-full lg:w-1/2 h-48 lg:h-auto lg:min-h-screen overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-forest-700 via-forest-600 to-earthbrown-700">
          <img
            src={heroImage}
            alt=""
            className="w-full h-full object-cover opacity-30 mix-blend-overlay"
          />
        </div>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_rgba(232,117,26,0.2),_transparent_60%)]" />
        <div className="relative h-full flex flex-col items-center justify-center p-8 text-center">
          <Mountain className="w-16 h-16 text-warmorange-400 mb-6" />
          <h2 className="font-serif text-3xl lg:text-4xl font-bold text-white mb-4">
            加入我们
          </h2>
          <p className="text-white/80 max-w-md leading-relaxed">
            注册账号，开启你的户外探险之旅
          </p>
        </div>
      </div>

      {/* Form Section */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12 bg-cream-50">
        <div className="w-full max-w-md animate-fade-in-up">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-forest-500 to-forest-700 flex items-center justify-center shadow-lg shadow-forest-600/30">
              <Mountain className="w-5 h-5 text-white" />
            </div>
            <span className="font-serif text-xl font-bold text-earthbrown-800">野游</span>
          </div>
          <h1 className="text-2xl font-bold text-earthbrown-800 mt-6 mb-1">创建账号</h1>
          <p className="text-earthbrown-500 mb-8">填写信息，即刻出发</p>

          <form onSubmit={handleSubmit} className="space-y-5">
            {errors.general && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
                {errors.general}
              </div>
            )}

            <div>
              <label className={cn('label-base', errors.phone && 'text-red-500')}>手机号</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => { setPhone(e.target.value); clearError('phone') }}
                placeholder="请输入手机号"
                className={cn('input-base', errors.phone && 'border-red-400 focus:ring-red-500/30 focus:border-red-400')}
              />
              {errors.phone && <p className="mt-1.5 text-sm text-red-500">{errors.phone}</p>}
            </div>

            <div>
              <label className={cn('label-base', errors.nickname && 'text-red-500')}>昵称</label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => { setNickname(e.target.value); clearError('nickname') }}
                placeholder="请输入昵称"
                className={cn('input-base', errors.nickname && 'border-red-400 focus:ring-red-500/30 focus:border-red-400')}
              />
              {errors.nickname && <p className="mt-1.5 text-sm text-red-500">{errors.nickname}</p>}
            </div>

            <div>
              <label className={cn('label-base', errors.password && 'text-red-500')}>密码</label>
              <input
                type="password"
                value={password}
                onChange={(e) => { setPassword(e.target.value); clearError('password') }}
                placeholder="至少6个字符"
                className={cn('input-base', errors.password && 'border-red-400 focus:ring-red-500/30 focus:border-red-400')}
              />
              {errors.password && <p className="mt-1.5 text-sm text-red-500">{errors.password}</p>}
            </div>

            <div>
              <label className={cn('label-base', errors.confirmPassword && 'text-red-500')}>确认密码</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => { setConfirmPassword(e.target.value); clearError('confirmPassword') }}
                placeholder="再次输入密码"
                className={cn('input-base', errors.confirmPassword && 'border-red-400 focus:ring-red-500/30 focus:border-red-400')}
              />
              {errors.confirmPassword && <p className="mt-1.5 text-sm text-red-500">{errors.confirmPassword}</p>}
            </div>

            <div>
              <label className="label-base">公司名称 <span className="text-earthbrown-400 font-normal">（选填）</span></label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="企业团建可填写公司名称"
                className="input-base"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full py-3 text-base"
            >
              {isLoading ? '注册中...' : '注 册'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-earthbrown-500">
            已有账号？
            <Link to="/login" className="text-forest-600 font-medium hover:text-forest-700 ml-1">
              立即登录
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
