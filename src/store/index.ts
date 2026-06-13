import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User, CartItem, OrderItem, OrderStatus } from '@/types'
import { authApi } from '@/lib/api'

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (phone: string, password: string) => Promise<void>
  register: (data: { phone: string; password: string; nickname?: string; companyName?: string }) => Promise<void>
  logout: () => void
  setUser: (user: User) => void
  fetchMe: () => Promise<void>
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (phone: string, password: string) => {
        set({ isLoading: true })
        try {
          const res = await authApi.login(phone, password)
          const { token, user } = res.data
          localStorage.setItem('auth_token', token)
          set({ user, token, isAuthenticated: true, isLoading: false })
        } catch (err) {
          set({ isLoading: false })
          throw err
        }
      },

      register: async (data) => {
        set({ isLoading: true })
        try {
          const res = await authApi.register(data)
          const { token, user } = res.data
          localStorage.setItem('auth_token', token)
          set({ user, token, isAuthenticated: true, isLoading: false })
        } catch (err) {
          set({ isLoading: false })
          throw err
        }
      },

      logout: () => {
        localStorage.removeItem('auth_token')
        set({ user: null, token: null, isAuthenticated: false })
      },

      setUser: (user: User) => set({ user }),

      fetchMe: async () => {
        const token = localStorage.getItem('auth_token')
        if (!token) return
        try {
          const res = await authApi.me()
          const { user } = res.data
          set({ user, token, isAuthenticated: true })
        } catch {
          localStorage.removeItem('auth_token')
          set({ user: null, token: null, isAuthenticated: false })
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ user: state.user, token: state.token, isAuthenticated: state.isAuthenticated }),
    },
  ),
)

interface CartState {
  items: CartItem[]
  addItem: (item: CartItem) => void
  removeItem: (id: string) => void
  updateQuantity: (id: string, quantity: number) => void
  updateDates: (id: string, startDate: string, endDate: string, days: number) => void
  clearCart: () => void
  getTotalItems: () => number
  toOrderItems: () => OrderItem[]
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (item) => {
        const existing = get().items.find(
          (i) =>
            i.type === item.type &&
            i.skuId === item.skuId &&
            i.activityId === item.activityId &&
            i.startDate === item.startDate &&
            i.endDate === item.endDate,
        )
        if (existing) {
          set({
            items: get().items.map((i) =>
              i.id === existing.id
                ? { ...i, quantity: i.quantity + item.quantity }
                : i,
            ),
          })
        } else {
          set({ items: [...get().items, item] })
        }
      },

      removeItem: (id) => {
        set({ items: get().items.filter((i) => i.id !== id) })
      },

      updateQuantity: (id, quantity) => {
        if (quantity <= 0) {
          get().removeItem(id)
          return
        }
        set({
          items: get().items.map((i) =>
            i.id === id ? { ...i, quantity } : i,
          ),
        })
      },

      updateDates: (id, startDate, endDate, days) => {
        set({
          items: get().items.map((i) =>
            i.id === id ? { ...i, startDate, endDate, days } : i,
          ),
        })
      },

      clearCart: () => set({ items: [] }),

      getTotalItems: () => {
        return get().items.reduce((sum, i) => sum + i.quantity, 0)
      },

      toOrderItems: () => {
        return get().items.map((item) => ({
          type: item.type,
          skuId: item.skuId,
          activityId: item.activityId,
          quantity: item.quantity,
          startDate: item.startDate,
          endDate: item.endDate,
          days: item.days,
          unitPrice: item.dailyPrice || item.unitPrice || 0,
          subtotal: (item.dailyPrice || item.unitPrice || 0) * item.days * item.quantity,
        }))
      },
    }),
    { name: 'cart-storage' },
  ),
)

interface ToastState {
  toasts: Array<{ id: string; type: 'success' | 'error' | 'info' | 'warning'; message: string }>
  showToast: (type: 'success' | 'error' | 'info' | 'warning', message: string) => void
  removeToast: (id: string) => void
}

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],

  showToast: (type, message) => {
    const id = Date.now().toString() + Math.random().toString(36).slice(2, 6)
    set({ toasts: [...get().toasts, { id, type, message }] })
    setTimeout(() => {
      get().removeToast(id)
    }, 3500)
  },

  removeToast: (id) => {
    set({ toasts: get().toasts.filter((t) => t.id !== id) })
  },
}))

interface OrderFilterState {
  statusFilter: OrderStatus | 'all'
  setStatusFilter: (status: OrderStatus | 'all') => void
  page: number
  setPage: (page: number) => void
}

export const useOrderFilterStore = create<OrderFilterState>((set) => ({
  statusFilter: 'all',
  setStatusFilter: (status) => set({ statusFilter: status, page: 1 }),
  page: 1,
  setPage: (page) => set({ page }),
}))
