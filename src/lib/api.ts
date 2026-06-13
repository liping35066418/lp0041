import type {
  User,
  Equipment,
  EquipmentCategory,
  EquipmentSKUWithStatus,
  TeamRoute,
  TeamActivity,
  Order,
  OrderStatus,
  Coupon,
  Package,
  PricingResult,
  PreviewResult,
  AvailabilityResult,
  InventoryStats,
  AdminOverviewStats,
  DamageRecord,
  InspectionRecord,
  Enrollment,
  DamageLevel,
  OrderItem,
  ApiResponse,
  Participant,
  ActivityStatus,
  PaginatedData,
} from '@/types'

const API_BASE = '/api'

interface RequestOptions extends RequestInit {
  auth?: boolean
  params?: Record<string, unknown>
}

function getToken(): string | null {
  return localStorage.getItem('auth_token')
}

function buildQueryString(params: Record<string, unknown>): string {
  const searchParams = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, String(value))
    }
  }
  return searchParams.toString()
}

interface ApiResult<T> {
  success: boolean
  data: T
  pagination?: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
  error?: string
}

async function request<T>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<ApiResult<T>> {
  const { auth = false, params, headers, ...rest } = options

  const url = params && Object.keys(params).length > 0
    ? `${API_BASE}${endpoint}?${buildQueryString(params)}`
    : `${API_BASE}${endpoint}`

  const defaultHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
  }

  if (auth) {
    const token = getToken()
    if (token) {
      defaultHeaders['Authorization'] = `Bearer ${token}`
    }
  }

  const response = await fetch(url, {
    ...rest,
    headers: {
      ...defaultHeaders,
      ...headers,
    },
  })

  const raw = (await response.json()) as ApiResponse<T>

  if (!response.ok || !raw.success) {
    throw new Error(raw.error || '请求失败')
  }

  return {
    success: true,
    data: raw.data as T,
    pagination: raw.pagination,
  }
}

export interface ListEquipmentParams extends Record<string, unknown> {
  categoryId?: number | string
  keyword?: string
  minPrice?: number
  maxPrice?: number
  page?: number
  pageSize?: number
  sortBy?: string
}

export interface ListOrdersParams extends Record<string, unknown> {
  status?: OrderStatus
  page?: number
  pageSize?: number
}

export const authApi = {
  login: (phone: string, password: string) =>
    request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone, password }),
    }),

  register: (data: { phone: string; password: string; nickname?: string; companyName?: string }) =>
    request<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  me: () =>
    request<{ user: User }>('/auth/me', { auth: true }),

  logout: () =>
    request('/auth/logout', { method: 'POST', auth: true }),
}

export const equipmentApi = {
  getCategories: () =>
    request<EquipmentCategory[]>('/equipment/categories'),

  getList: (params: ListEquipmentParams = {}) =>
    request<Equipment[]>('/equipment', { params }),

  getDetail: (id: number) =>
    request<Equipment & { skus?: EquipmentSKUWithStatus[] }>(`/equipment/${id}`),

  getAvailability: (id: number, start: string, end: string) =>
    request<{
      equipmentId: number
      startDate: string
      endDate: string
      skus: AvailabilityResult[]
    }>(`/equipment/${id}/availability`, {
      params: { start, end },
    }),

  createEquipment: (data: unknown) =>
    request<Equipment>('/equipment', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(data),
    }),

  updateEquipment: (id: number, data: unknown) =>
    request<Equipment>(`/equipment/${id}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(data),
    }),

  registerDamage: (id: number, data: { skuId: number; level: DamageLevel; description: string; images?: string[] }) =>
    request<{ damage: DamageRecord; sku: EquipmentSKUWithStatus; compensationAmount: number }>(
      `/equipment/${id}/damage`,
      {
        method: 'POST',
        auth: true,
        body: JSON.stringify(data),
      },
    ),
}

export const inventoryApi = {
  getStats: (forceRefresh = false) =>
    request<InventoryStats>('/inventory/stats', {
      params: { forceRefresh: forceRefresh ? 'true' : 'false' },
    }),

  getSku: (skuId: number) =>
    request<EquipmentSKUWithStatus>(`/inventory/sku/${skuId}`),

  getSkuLedger: (skuId: number, limit = 100) =>
    request<{ skuId: number; list: Array<unknown>; total: number }>(
      `/inventory/sku/${skuId}/ledger`,
      { auth: true, params: { limit } },
    ),

  getSkuAvailable: (skuId: number, start: string, end: string) =>
    request<{
      skuId: number
      startDate: string
      endDate: string
      totalStock: number
      rentedCount: number
      available: number
      conflictDates: string[]
    }>(`/inventory/sku/${skuId}/available`, { params: { start, end } }),

  adjustStock: (skuId: number, data: { delta: number; reason: string; operatorId?: number; orderId?: string }) =>
    request<{ sku: EquipmentSKUWithStatus; ledger: unknown }>(
      `/inventory/sku/${skuId}/adjust`,
      {
        method: 'POST',
        auth: true,
        body: JSON.stringify(data),
      },
    ),

  doInspection: (skuId: number, data: {
    orderId?: number | string | null
    statusResult: string
    notes: string
    images?: string[]
    inspectorId?: number
  }) =>
    request<{ inspection: InspectionRecord; sku: EquipmentSKUWithStatus }>(
      `/inventory/${skuId}/inspection`,
      {
        method: 'POST',
        auth: true,
        body: JSON.stringify(data),
      },
    ),

  listInspections: (skuId: number) =>
    request<{ skuId: number; list: InspectionRecord[]; total: number }>(
      `/inventory/sku/${skuId}/inspections`,
      { auth: true },
    ),

  listDamages: (skuId: number) =>
    request<{ skuId: number; list: DamageRecord[]; total: number }>(
      `/inventory/sku/${skuId}/damages`,
      { auth: true },
    ),
}

export const teamApi = {
  getRoutes: () =>
    request<TeamRoute[]>('/team/routes'),

  getRoute: (id: number) =>
    request<TeamRoute>(`/team/routes/${id}`),

  getActivities: (params?: { status?: string | number; page?: number; pageSize?: number }) =>
    request<TeamActivity[]>('/team/activities', { params: params || {} }),

  getActivity: (id: number) =>
    request<TeamActivity & { route?: TeamRoute }>(`/team/activities/${id}`),

  enrollActivity: (id: number, data: {
    contactName: string
    contactPhone: string
    participants: Participant[]
    couponCode?: string
    depositRatio?: number
  }) =>
    request<{ enrollment: Enrollment; order: Order }>(
      `/team/activities/${id}/enroll`,
      {
        method: 'POST',
        auth: true,
        body: JSON.stringify(data),
      },
    ),

  getRoster: (id: number) =>
    request<{
      activity: TeamActivity
      enrollments: Enrollment[]
      totalParticipants: number
    }>(`/team/activities/${id}/roster`, { auth: true }),

  confirmActivity: (id: number) =>
    request<{ message: string }>(
      `/team/activities/${id}/confirm`,
      { method: 'POST', auth: true },
    ),

  getCoupons: (validOnly = false) =>
    request<Coupon[]>('/team/coupons', { params: { validOnly: validOnly ? 'true' : 'false' } }),

  getPackages: (validOnly = false) =>
    request<Package[]>('/team/packages', { params: { validOnly: validOnly ? 'true' : 'false' } }),
}

export const ordersApi = {
  getList: (params: ListOrdersParams = {}) =>
    request<Order[]>('/orders', { auth: true, params }),

  getOverdueOrders: () =>
    request<Order[]>('/orders/overdue', { auth: true }),

  getDetail: (id: string) =>
    request<{
      order: Order
      rentalPeriods: Array<{
        id: number
        orderId: string
        skuId: number
        startDate: string
        endDate: string
        quantity: number
        status: string
      }>
      compensations: Array<{
        id: number
        orderId: string
        skuId: number
        damageLevel: string
        amount: number
        description: string
        status: string
        createdAt: string
      }>
    }>(`/orders/${id}`, { auth: true }),

  preview: (data: {
    items: OrderItem[]
    couponCode?: string
    depositRatio?: number
  }) =>
    request<PreviewResult>('/orders/preview', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(data),
    }),

  create: (data: {
    items: OrderItem[]
    couponCode?: string
    depositRatio?: number
  }) =>
    request<Order>('/orders', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(data),
    }),

  updateStatus: (id: string, fromStatus: OrderStatus, toStatus: OrderStatus) =>
    request<{ message: string }>(`/orders/${id}/status`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify({ fromStatus, toStatus }),
    }),

  processReturn: (id: string) =>
    request<{
      message: string
      overdueFee: number
      actualReturnDate: string
    }>(`/orders/${id}/return`, {
      method: 'POST',
      auth: true,
    }),

  processCompensation: (id: string, items: Array<{
    skuId: number
    damageLevel: DamageLevel
    description?: string
  }>) =>
    request<{
      message: string
      totalCompensation: number
      records: Array<unknown>
      order: Order
    }>(`/orders/${id}/compensate`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ items }),
    }),
}

export const adminApi = {
  getOverviewStats: () =>
    request<AdminOverviewStats>('/admin/stats/overview', { auth: true }),
}
