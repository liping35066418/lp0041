export enum OrderStatus {
  PENDING_PAYMENT = 'pending_payment',
  PAID = 'paid',
  RENTING = 'renting',
  PENDING_RETURN = 'pending_return',
  INSPECTING = 'inspecting',
  COMPENSATING = 'compensating',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  REFUNDED = 'refunded',
}

export enum ActivityStatus {
  RECRUITING = 'recruiting',
  CONFIRMED = 'confirmed',
  CANCELLED = 'cancelled',
  COMPLETED = 'completed',
}

export enum DamageLevel {
  NONE = 'none',
  MINOR = 'minor',
  MODERATE = 'moderate',
  SEVERE = 'severe',
  TOTAL = 'total',
}

export enum CouponType {
  FIXED = 'fixed',
  PERCENT = 'percent',
}

export enum PackageType {
  TEAM_PACKAGE = 'team_package',
  RENTAL_PACKAGE = 'rental_package',
}

export enum UserRole {
  USER = 'user',
  ADMIN = 'admin',
}

export enum SkuStatus {
  AVAILABLE = 'available',
  DAMAGED = 'damaged',
  MAINTENANCE = 'maintenance',
  DISABLED = 'disabled',
}

export interface User {
  id: number
  phone: string
  nickname: string
  role: UserRole
  companyName?: string
  createdAt: string
}

export interface EquipmentSKU {
  id: number
  equipmentId: number
  specName: string
  totalStock: number
  dailyPrice: number
  deposit: number
  originalPrice: number
}

export interface EquipmentSKUWithStatus extends EquipmentSKU {
  availableStock?: number
  status?: SkuStatus
}

export interface PaginatedData<T> {
  list: T[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}

export interface EquipmentCategory {
  id: number
  name: string
  icon: string
  parentId: number | null
  sort: number
  children?: EquipmentCategory[]
  equipmentCount?: number
}

export interface Equipment {
  id: number
  categoryId: number
  name: string
  description: string
  images: string[]
  brand: string
  skus?: EquipmentSKUWithStatus[]
  categoryName?: string
}

export interface TeamRoute {
  id: number
  name: string
  difficulty: 1 | 2 | 3 | 4 | 5
  days: number
  description: string
  itinerary: Array<{ day: number; title: string; content: string }>
  basePrice: number
  minGroupSize: number
  maxGroupSize: number
}

export interface TeamActivity {
  id: number
  routeId: number
  startDate: string
  endDate: string
  minPeople: number
  maxPeople: number
  enrolledCount: number
  status: ActivityStatus
  deadline: string
  route?: TeamRoute
}

export interface Participant {
  name: string
  idCard: string
  phone: string
  emergencyContact: string
}

export interface Enrollment {
  id: number
  activityId: number
  orderId: string
  contactName: string
  contactPhone: string
  participants: Participant[]
}

export type OrderItemType = 'rental' | 'team_package' | 'individual_rental'

export interface OrderItem {
  type: OrderItemType
  skuId?: number
  activityId?: number
  packageId?: number
  quantity: number
  startDate: string
  endDate: string
  days: number
  unitPrice: number
  subtotal: number
  skuName?: string
  equipmentName?: string
}

export interface DiscountApplied {
  couponId?: number
  packageId?: number
  description: string
  amount: number
}

export interface PaymentSplit {
  depositAmount: number
  finalAmount: number
  depositPaid: boolean
  finalPaid: boolean
}

export interface Order {
  id: string
  userId: number
  orderNo: string
  items: OrderItem[]
  totalAmount: number
  discountAmount: number
  discounts: DiscountApplied[]
  paymentSplit: PaymentSplit
  rentalDepositTotal: number
  status: OrderStatus
  compensationAmount: number
  createdAt: string
  updatedAt: string
  actualReturnDate?: string
  overdueFee?: number
}

export interface Coupon {
  id: number
  code: string
  name: string
  type: CouponType
  value: number
  minAmount: number
  validFrom: string
  validTo: string
  usedCount: number
  maxCount: number
  stackable: boolean
}

export interface Package {
  id: number
  name: string
  type: PackageType
  minPeople: number
  discountRate: number
  stackable: boolean
  validFrom: string
  validTo: string
}

export interface RentalPeriod {
  id: number
  orderId: string
  skuId: number
  startDate: string
  endDate: string
  quantity: number
  status: string
}

export interface Compensation {
  id: number
  orderId: string
  skuId: number
  damageLevel: DamageLevel
  amount: number
  description: string
  status: string
  createdAt: string
}

export interface AvailabilityResult {
  skuId: number
  available: boolean
  conflictDates: string[]
  maxAvailable: number
  totalStock: number
  rentedCount: number
  specName?: string
  dailyPrice?: number
  deposit?: number
}

export interface PricingBreakdown {
  item: string
  days: number
  unitPrice: number
  quantity: number
  subtotal: number
}

export interface PricingResult {
  originalTotal: number
  packageDiscount: number
  couponDiscount: number
  finalTotal: number
  depositAmount: number
  finalAmount: number
  depositTotal: number
  breakdown: PricingBreakdown[]
  discounts: DiscountApplied[]
  couponId?: number
  packageId?: number
}

export interface PreviewResult {
  pricing: PricingResult
  availability: {
    allAvailable: boolean
    details: Array<{
      skuId?: number
      activityId?: number
      available: boolean
      conflictDates?: string[]
      maxAvailable?: number
    }>
  }
}

export interface InventoryStats {
  totalSkus: number
  totalStockValue: number
  lowStockAlerts: number
  damagedCount: number
  totalEquipmentCount: number
  lastUpdated: string
}

export interface AdminOverviewStats {
  todayRevenue: number
  todayOrderCount: number
  rentingCount: number
  pendingInspectionCount: number
  ongoingActivityCount: number
  weeklyTrend: Array<{ date: string; revenue: number; orderCount: number }>
}

export interface DamageRecord {
  id: number
  skuId: number
  orderId: number | string | null
  level: DamageLevel
  description: string
  images: string[]
  reportedBy: number
  createdAt: string
  skuSpecName?: string
  equipmentName?: string
}

export interface InspectionRecord {
  id: number
  skuId: number
  orderId: number | string | null
  statusResult: string
  notes: string
  images: string[]
  inspectorId: number
  createdAt: string
  skuSpecName?: string
  equipmentName?: string
}

export interface CartItem {
  id: string
  type: OrderItemType
  skuId?: number
  activityId?: number
  quantity: number
  startDate: string
  endDate: string
  days: number
  unitPrice: number
  skuName?: string
  equipmentName?: string
  activityName?: string
  deposit?: number
  dailyPrice?: number
}

export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  message?: string
  pagination?: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}

export const OrderStatusLabels: Record<OrderStatus, string> = {
  [OrderStatus.PENDING_PAYMENT]: '待支付',
  [OrderStatus.PAID]: '已支付',
  [OrderStatus.RENTING]: '租用中',
  [OrderStatus.PENDING_RETURN]: '待归还',
  [OrderStatus.INSPECTING]: '巡检中',
  [OrderStatus.COMPENSATING]: '赔付中',
  [OrderStatus.COMPLETED]: '已完成',
  [OrderStatus.CANCELLED]: '已取消',
  [OrderStatus.REFUNDED]: '已退款',
}

export const OrderStatusColors: Record<OrderStatus, string> = {
  [OrderStatus.PENDING_PAYMENT]: 'bg-amber-100 text-amber-800',
  [OrderStatus.PAID]: 'bg-blue-100 text-blue-800',
  [OrderStatus.RENTING]: 'bg-forest-100 text-forest-800',
  [OrderStatus.PENDING_RETURN]: 'bg-purple-100 text-purple-800',
  [OrderStatus.INSPECTING]: 'bg-cyan-100 text-cyan-800',
  [OrderStatus.COMPENSATING]: 'bg-red-100 text-red-800',
  [OrderStatus.COMPLETED]: 'bg-gray-100 text-gray-800',
  [OrderStatus.CANCELLED]: 'bg-gray-200 text-gray-600',
  [OrderStatus.REFUNDED]: 'bg-gray-200 text-gray-600',
}

export const ActivityStatusLabels: Record<ActivityStatus, string> = {
  [ActivityStatus.RECRUITING]: '招募中',
  [ActivityStatus.CONFIRMED]: '已成行',
  [ActivityStatus.CANCELLED]: '已取消',
  [ActivityStatus.COMPLETED]: '已完成',
}

export const ActivityStatusColors: Record<ActivityStatus, string> = {
  [ActivityStatus.RECRUITING]: 'bg-warmorange-100 text-warmorange-800',
  [ActivityStatus.CONFIRMED]: 'bg-forest-100 text-forest-800',
  [ActivityStatus.CANCELLED]: 'bg-gray-200 text-gray-600',
  [ActivityStatus.COMPLETED]: 'bg-gray-100 text-gray-800',
}

export const DamageLevelLabels: Record<DamageLevel, string> = {
  [DamageLevel.NONE]: '无损坏',
  [DamageLevel.MINOR]: '轻微损坏',
  [DamageLevel.MODERATE]: '中度损坏',
  [DamageLevel.SEVERE]: '严重损坏',
  [DamageLevel.TOTAL]: '报废',
}

export const DamageLevelCompensationRates: Record<DamageLevel, number> = {
  [DamageLevel.NONE]: 0,
  [DamageLevel.MINOR]: 0.1,
  [DamageLevel.MODERATE]: 0.4,
  [DamageLevel.SEVERE]: 0.8,
  [DamageLevel.TOTAL]: 1.0,
}

export const DifficultyLabels: Record<number, string> = {
  1: '入门级',
  2: '初级',
  3: '中级',
  4: '高级',
  5: '专家级',
}
