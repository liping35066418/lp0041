import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  Mountain,
  ShoppingCart,
  User,
  Search,
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  Package as PackageIcon,
  UserCircle,
} from 'lucide-react'
import { useAuthStore, useCartStore } from '@/store'
import { cn } from '@/lib/utils'
import { UserRole } from '@/types'

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchValue, setSearchValue] = useState('')
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  const { user, isAuthenticated, logout } = useAuthStore()
  const { getTotalItems } = useCartStore()
  const navigate = useNavigate()
  const location = useLocation()
  const cartCount = getTotalItems()
  const isAdmin = user?.role === UserRole.ADMIN

  const navLinks = [
    { path: '/', label: '首页' },
    { path: '/equipment', label: '装备商城' },
    { path: '/team-building', label: '团建中心' },
  ]

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchValue.trim()) {
      navigate(`/equipment?keyword=${encodeURIComponent(searchValue.trim())}`)
      setSearchOpen(false)
      setSearchValue('')
    }
  }

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/'
    return location.pathname.startsWith(path)
  }

  return (
    <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-forest-100/50">
      <div className="container mx-auto">
        <div className="flex items-center justify-between h-16 lg:h-20">
          <Link to="/" className="flex items-center gap-2 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-forest-500 to-forest-700 flex items-center justify-center shadow-lg shadow-forest-500/20 group-hover:scale-105 transition-transform">
              <Mountain className="w-6 h-6 text-white" />
            </div>
            <div className="hidden sm:block">
              <span className="font-serif text-lg font-bold text-earthbrown-800 block leading-tight">野游户外</span>
              <span className="text-xs text-earthbrown-500">WILD CAMP RENTAL</span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={cn(
                  'px-4 py-2 rounded-lg text-sm font-medium transition-all',
                  isActive(link.path)
                    ? 'bg-forest-50 text-forest-700'
                    : 'text-earthbrown-700 hover:bg-forest-50/50 hover:text-forest-600',
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSearchOpen((v) => !v)}
              className="p-2.5 rounded-xl text-earthbrown-600 hover:bg-forest-50 hover:text-forest-600 transition-all"
              aria-label="搜索"
            >
              <Search className="w-5 h-5" />
            </button>

            <Link
              to="/cart"
              className="relative p-2.5 rounded-xl text-earthbrown-600 hover:bg-forest-50 hover:text-forest-600 transition-all"
              aria-label="购物车"
            >
              <ShoppingCart className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-warmorange-500 text-white text-xs font-bold rounded-full flex items-center justify-center shadow-lg">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </Link>

            {isAuthenticated ? (
              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className="flex items-center gap-2 p-1.5 pl-2 rounded-xl hover:bg-forest-50 transition-all"
                >
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-forest-400 to-forest-600 flex items-center justify-center text-white text-sm font-medium">
                    {user?.nickname?.[0] || user?.phone?.slice(-1) || '?'}
                  </div>
                  <span className="hidden md:block text-sm text-earthbrown-700 font-medium max-w-20 truncate">
                    {user?.nickname || '用户'}
                  </span>
                </button>

                {userMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setUserMenuOpen(false)} />
                    <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-2xl border border-earthbrown-100 shadow-xl shadow-earthbrown-200/50 overflow-hidden z-40 animate-fade-in-up">
                      <div className="p-4 bg-gradient-to-br from-forest-50 to-cream-50 border-b border-earthbrown-100">
                        <p className="text-sm font-medium text-earthbrown-800">{user?.nickname || '用户'}</p>
                        <p className="text-xs text-earthbrown-500 mt-0.5">{user?.phone}</p>
                        {isAdmin && (
                          <span className="inline-block mt-2 px-2 py-0.5 bg-forest-100 text-forest-700 text-xs rounded-full font-medium">
                            管理员
                          </span>
                        )}
                      </div>
                      <div className="p-2">
                        <Link
                          to="/user/orders"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-earthbrown-700 hover:bg-forest-50 hover:text-forest-700 transition-colors"
                        >
                          <PackageIcon className="w-4 h-4" /> 我的订单
                        </Link>
                        <Link
                          to="/user/profile"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-earthbrown-700 hover:bg-forest-50 hover:text-forest-700 transition-colors"
                        >
                          <UserCircle className="w-4 h-4" /> 个人中心
                        </Link>
                        {isAdmin && (
                          <Link
                            to="/admin"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-earthbrown-700 hover:bg-forest-50 hover:text-forest-700 transition-colors"
                          >
                            <LayoutDashboard className="w-4 h-4" /> 管理后台
                          </Link>
                        )}
                        <div className="my-2 border-t border-earthbrown-100" />
                        <button
                          onClick={() => {
                            logout()
                            setUserMenuOpen(false)
                            navigate('/')
                          }}
                          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <LogOut className="w-4 h-4" /> 退出登录
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-forest-600 to-forest-700 text-white text-sm font-medium shadow-lg shadow-forest-600/20 hover:shadow-xl hover:shadow-forest-600/30 hover:-translate-y-0.5 transition-all"
              >
                <User className="w-4 h-4" />
                <span className="hidden sm:inline">登录</span>
              </Link>
            )}

            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="lg:hidden p-2.5 rounded-xl text-earthbrown-600 hover:bg-forest-50 transition-all"
              aria-label="菜单"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {searchOpen && (
          <form onSubmit={handleSearch} className="pb-4 animate-fade-in-up">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-earthbrown-400" />
              <input
                type="text"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder="搜索装备、线路..."
                className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-earthbrown-50 border-0 focus:ring-2 focus:ring-forest-500/30 text-earthbrown-800 placeholder-earthbrown-400"
                autoFocus
              />
            </div>
          </form>
        )}
      </div>

      {menuOpen && (
        <div className="lg:hidden border-t border-earthbrown-100 animate-fade-in-up">
          <nav className="container mx-auto py-4 flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setMenuOpen(false)}
                className={cn(
                  'px-4 py-3 rounded-xl text-base font-medium transition-all',
                  isActive(link.path)
                    ? 'bg-forest-50 text-forest-700'
                    : 'text-earthbrown-700 hover:bg-forest-50/50',
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  )
}
