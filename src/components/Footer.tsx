import { Link } from 'react-router-dom'
import {
  Mountain,
  Phone,
  Mail,
  MapPin,
  Facebook,
  Instagram,
  Twitter,
  ShieldCheck,
  Truck,
  HeadphonesIcon,
  Award,
} from 'lucide-react'

export default function Footer() {
  const year = new Date().getFullYear()

  const features = [
    { icon: ShieldCheck, title: '品质保障', desc: '专业装备定期巡检' },
    { icon: Truck, title: '极速取还', desc: '支持同城闪送/自提' },
    { icon: HeadphonesIcon, title: '专属客服', desc: '7x24小时响应' },
    { icon: Award, title: '专业定制', desc: '团建方案1对1服务' },
  ]

  return (
    <footer className="bg-earthbrown-800 text-earthbrown-100 mt-20">
      <div className="container mx-auto">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 py-12 -mx-4">
          {features.map((f, i) => (
            <div key={i} className="flex items-start gap-3 px-4">
              <div className="w-10 h-10 rounded-xl bg-forest-600/20 flex items-center justify-center flex-shrink-0">
                <f.icon className="w-5 h-5 text-forest-400" />
              </div>
              <div>
                <p className="font-medium text-white">{f.title}</p>
                <p className="text-sm text-earthbrown-300 mt-0.5">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-earthbrown-700/50 py-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 -mx-4">
            <div className="px-4">
              <Link to="/" className="flex items-center gap-2 mb-4">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-forest-500 to-forest-700 flex items-center justify-center">
                  <Mountain className="w-6 h-6 text-white" />
                </div>
                <span className="font-serif text-lg font-bold text-white">野游户外</span>
              </Link>
              <p className="text-sm text-earthbrown-300 leading-relaxed mb-6">
                专业户外装备租赁与团建服务平台，致力于为户外爱好者和企业团队提供高品质、安全、便捷的一站式服务。
              </p>
              <div className="flex gap-3">
                {[Facebook, Instagram, Twitter].map((Icon, i) => (
                  <a
                    key={i}
                    href="#"
                    className="w-9 h-9 rounded-xl bg-earthbrown-700/50 flex items-center justify-center hover:bg-forest-600 transition-colors"
                  >
                    <Icon className="w-4 h-4" />
                  </a>
                ))}
              </div>
            </div>

            <div className="px-4">
              <h4 className="font-semibold text-white mb-4">快速导航</h4>
              <ul className="space-y-2.5">
                {[
                  { label: '首页', path: '/' },
                  { label: '装备商城', path: '/equipment' },
                  { label: '团建中心', path: '/team-building' },
                  { label: '关于我们', path: '/about' },
                ].map((l) => (
                  <li key={l.path}>
                    <Link to={l.path} className="text-sm text-earthbrown-300 hover:text-forest-400 transition-colors">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="px-4">
              <h4 className="font-semibold text-white mb-4">帮助中心</h4>
              <ul className="space-y-2.5">
                {['租赁流程', '押金说明', '赔付标准', '常见问题'].map((l) => (
                  <li key={l}>
                    <a href="#" className="text-sm text-earthbrown-300 hover:text-forest-400 transition-colors">
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="px-4">
              <h4 className="font-semibold text-white mb-4">联系我们</h4>
              <ul className="space-y-3">
                <li className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-forest-400 flex-shrink-0" />
                  <span className="text-sm text-earthbrown-300">400-888-6666</span>
                </li>
                <li className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-forest-400 flex-shrink-0" />
                  <span className="text-sm text-earthbrown-300">service@wildcamp.com</span>
                </li>
                <li className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-forest-400 flex-shrink-0 mt-0.5" />
                  <span className="text-sm text-earthbrown-300">杭州市西湖区西溪路888号野游基地</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="border-t border-earthbrown-700/50 py-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-earthbrown-400">
            <p>© {year} 野游户外 WildCamp. All rights reserved.</p>
            <div className="flex gap-6">
              <a href="#" className="hover:text-forest-400 transition-colors">用户协议</a>
              <a href="#" className="hover:text-forest-400 transition-colors">隐私政策</a>
              <a href="#" className="hover:text-forest-400 transition-colors">营业执照</a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
