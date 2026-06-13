import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'
import Toast from './Toast'
import { useAuthStore } from '@/store'

export default function Layout() {
  const { fetchMe } = useAuthStore()
  const location = useLocation()

  useEffect(() => {
    fetchMe()
  }, [fetchMe])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [location.pathname])

  return (
    <div className="min-h-screen flex flex-col bg-cream-50">
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-br from-forest-50/50 via-transparent to-warmorange-50/30 z-0" />
      <div className="pointer-events-none fixed inset-0 bg-noise opacity-[0.025] z-0" />

      <div className="relative z-10 flex flex-col min-h-screen">
        <Navbar />
        <main className="flex-1">
          <Outlet />
        </main>
        <Footer />
      </div>
      <Toast />
    </div>
  )
}
