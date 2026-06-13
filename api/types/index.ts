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

export interface User {
  id: number
  phone: string
  passwordHash: string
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

export interface Equipment {
  id: number
  categoryId: number
  name: string
  description: string
  images: string[]
  brand: string
  skus?: EquipmentSKU[]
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

export interface RentalPeriod {
  id: number
  orderId: string
  skuId: number
  startDate: string
  endDate: string
  quantity: number
  status: string
}

export interface Coupon {
  id: number
  code: string
  type: CouponType
  value: number
  minAmount: number
  validFrom: string
  validTo: string
  usedCount: number
  maxCount: number
  stackable: boolean
  name: string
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

export interface PricingRequest {
  items: OrderItem[]
  couponCode?: string
  userId?: number
  depositRatio?: number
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
  couponId?: number
  packageId?: number
}

export interface AvailabilityRequest {
  skuId: number
  startDate: string
  endDate: string
  quantity: number
}

export interface AvailabilityResult {
  skuId: number
  available: boolean
  conflictDates: string[]
  maxAvailable: number
  totalStock: number
  rentedCount: number
}

export interface AdminOverviewStats {
  todayRevenue: number
  todayOrderCount: number
  rentingCount: number
  pendingInspectionCount: number
  ongoingActivityCount: number
  weeklyTrend: Array<{ date: string; revenue: number; orderCount: number }>
}

export interface DecodedToken {
  userId: number
  role: UserRole
  iat?: number
  exp?: number
}

export enum SkuStatus {
  AVAILABLE = 'available',
  DAMAGED = 'damaged',
  MAINTENANCE = 'maintenance',
  DISABLED = 'disabled',
}

export enum LedgerType {
  INBOUND = 'inbound',
  OUTBOUND = 'outbound',
  ADJUST = 'adjust',
  RENTAL_OUT = 'rental_out',
  RENTAL_RETURN = 'rental_return',
}

export interface EquipmentCategory {
  id: number
  name: string
  icon: string
  parentId: number | null
  sort: number
}

export interface EquipmentCategoryNode extends EquipmentCategory {
  children?: EquipmentCategoryNode[]
}

export interface EquipmentSKUWithStatus extends EquipmentSKU {
  availableStock?: number
  status?: SkuStatus
}

export interface EquipmentWithCategory extends Equipment {
  categoryName?: string
  createdAt?: string
  updatedAt?: string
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
  reporterName?: string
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
  inspectorName?: string
}

export interface InventoryStats {
  totalSkus: number
  totalStockValue: number
  lowStockAlerts: number
  damagedCount: number
  totalEquipmentCount: number
  lastUpdated: string
}

export interface InventoryLedger {
  id: number
  skuId: number
  type: LedgerType
  quantity: number
  beforeStock: number
  afterStock: number
  reason: string
  operatorId: number | null
  orderId: string | null
  createdAt: string
}

export interface ListEquipmentFilters {
  categoryId?: number
  keyword?: string
  minPrice?: number
  maxPrice?: number
  page?: number
  pageSize?: number
  sortBy?: 'price_asc' | 'price_desc' | 'created_at_desc' | 'name_asc'
}

export interface PaginatedResult<T> {
  list: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface CreateEquipmentData {
  categoryId: number
  name: string
  description: string
  images: string[]
  brand: string
  skus: Omit<EquipmentSKU, 'id' | 'equipmentId'>[]
}

export interface UpdateEquipmentData {
  categoryId?: number
  name?: string
  description?: string
  images?: string[]
  brand?: string
}

export interface CreateDamageData {
  skuId: number
  orderId?: number | string | null
  level: DamageLevel
  description: string
  images: string[]
  reportedBy: number
}

export interface CreateInspectionData {
  skuId: number
  orderId?: number | string | null
  statusResult: string
  notes: string
  images?: string[]
  inspectorId: number
}

