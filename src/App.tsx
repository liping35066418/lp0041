import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import Layout from '@/components/Layout'
import Skeleton from '@/components/Skeleton'
import Home from '@/pages/Home'

const EquipmentList = lazy(() => import('@/pages/EquipmentList'))
const EquipmentDetail = lazy(() => import('@/pages/EquipmentDetail'))
const TeamBuildingList = lazy(() => import('@/pages/TeamBuildingList'))
const TeamBuildingDetail = lazy(() => import('@/pages/TeamBuildingDetail'))
const Cart = lazy(() => import('@/pages/Cart'))
const Checkout = lazy(() => import('@/pages/Checkout'))
const Login = lazy(() => import('@/pages/Login'))
const Register = lazy(() => import('@/pages/Register'))
const UserOrders = lazy(() => import('@/pages/UserOrders'))
const OrderDetail = lazy(() => import('@/pages/OrderDetail'))
const UserProfile = lazy(() => import('@/pages/UserProfile'))
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'))
const AdminEquipment = lazy(() => import('@/pages/admin/AdminEquipment'))
const AdminInventory = lazy(() => import('@/pages/admin/AdminInventory'))
const AdminOrders = lazy(() => import('@/pages/admin/AdminOrders'))
const AdminTeam = lazy(() => import('@/pages/admin/AdminTeam'))

function PageFallback({ title }: { title?: string }) {
  return (
    <div className="container mx-auto py-12">
      {title && <Skeleton variant="lg" className="mb-10" />}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="bg-white rounded-2xl overflow-hidden shadow-card">
            <Skeleton variant="card" />
            <div className="p-4 space-y-3">
              <Skeleton variant="md" />
              <Skeleton variant="text" className="w-2/3" />
              <Skeleton variant="sm" className="w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-earthbrown-50">
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-br from-forest-50/30 via-transparent to-warmorange-50/20 z-0" />
      <div className="relative z-10">
        {children}
      </div>
    </div>
  )
}

export default function App() {
  return (
    <Router>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          {/* Frontend routes with Layout */}
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/equipment" element={<EquipmentList />} />
            <Route path="/equipment/:id" element={<EquipmentDetail />} />
            <Route path="/team-building" element={<TeamBuildingList />} />
            <Route path="/team-building/:id" element={<TeamBuildingDetail />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/user/orders" element={<UserOrders />} />
            <Route path="/user/orders/:id" element={<OrderDetail />} />
            <Route path="/user/profile" element={<UserProfile />} />
          </Route>

          {/* Admin routes */}
          <Route
            path="/admin"
            element={
              <AdminLayout>
                <AdminDashboard />
              </AdminLayout>
            }
          />
          <Route
            path="/admin/equipment"
            element={
              <AdminLayout>
                <AdminEquipment />
              </AdminLayout>
            }
          />
          <Route
            path="/admin/inventory"
            element={
              <AdminLayout>
                <AdminInventory />
              </AdminLayout>
            }
          />
          <Route
            path="/admin/orders"
            element={
              <AdminLayout>
                <AdminOrders />
              </AdminLayout>
            }
          />
          <Route
            path="/admin/team"
            element={
              <AdminLayout>
                <AdminTeam />
              </AdminLayout>
            }
          />

          {/* 404 fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Router>
  )
}
