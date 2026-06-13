## 1. 架构设计

```mermaid
graph TB
    subgraph "客户端层 :3691"
        A["React SPA (用户端)"]
        B["React SPA (管理端)"]
    end
    subgraph "API网关/反向代理"
        C["Vite Dev Proxy / Nginx"]
    end
    subgraph "应用服务层 :8691"
        D["Express API Server"]
        D1["装备模块 Controller"]
        D2["订单模块 Controller"]
        D3["团建模块 Controller"]
        D4["管理模块 Controller"]
    end
    subgraph "业务逻辑层"
        E1["库存服务\n(含锁机制)"]
        E2["计价服务\n(套餐/优惠/定金)"]
        E3["时段冲突校验"]
        E4["状态机流转引擎"]
        E5["限流中间件"]
    end
    subgraph "数据层 (独立目录 ./data)"
        F1["SQLite 数据库"]
        F2["内存缓存\n(Map + TTL)"]
    end
    subgraph "日志层 (独立目录 ./logs)"
        G1["访问日志 (access.log)"]
        G2["错误日志 (error.log)"]
        G3["审计日志 (audit.log)"]
    end
    A --> C
    B --> C
    C --> D
    D --> D1 & D2 & D3 & D4
    D1 --> E1 & E3
    D2 --> E2 & E3 & E4
    D3 --> E4
    D4 --> E1 & E2 & E4
    E1 & E2 & E3 & E4 --> F1 & F2
    D --> G1 & G2 & G3
```

---

## 2. 技术选型说明

| 层级 | 技术栈 | 版本 | 说明 |
|------|--------|------|------|
| 前端 | React + TypeScript | 18.x | 用户端与管理端同构 |
| 前端路由 | react-router-dom | 6.x | 支持嵌套路由与动态参数 |
| 状态管理 | zustand | 4.x | 轻量级状态，支持持久化 |
| UI样式 | TailwindCSS | 3.x | 原子化CSS + 自定义主题 |
| 图标库 | lucide-react | 0.3xx | 统一线条风格图标 |
| 后端 | Express + TypeScript | 4.18 | RESTful API 服务 |
| 数据库 | better-sqlite3 | 11.x | 文件型DB，零部署，存于 `./data` |
| 限流 | express-rate-limit | 7.x | IP + 用户维度限流 |
| 数据校验 | zod | 3.x | Schema 校验与类型推导 |
| 日志 | winston | 3.x | 分级日志，独立目录输出 |
| 构建工具 | Vite | 5.x | 前端构建 + 后端TS编译 |

---

## 3. 路由定义

### 3.1 前端路由 (端口 3691)

| 路由 | 页面 | 权限 | 说明 |
|------|------|------|------|
| `/` | 首页 | 公开 | 英雄区 + 分类 + 热门 + 团建 |
| `/equipment` | 装备列表 | 公开 | 分类筛选、搜索、排序 |
| `/equipment/:id` | 装备详情 | 公开 | 详情、日历、规格选择 |
| `/team-building` | 团建列表 | 公开 | 线路展示、成团进度 |
| `/team-building/:id` | 团建详情 | 登录 | 行程、报名表单 |
| `/cart` | 购物车 | 登录 | 散租/团建商品管理 |
| `/checkout` | 结算页 | 登录 | 计价、优惠、时段校验、支付 |
| `/user/orders` | 我的订单 | 登录 | 订单列表、状态追踪 |
| `/user/orders/:id` | 订单详情 | 登录 | 明细、归还、赔付 |
| `/login` | 登录页 | 公开 | 手机号 + 验证码 |
| `/register` | 注册页 | 公开 | 个人/企业注册 |
| `/admin` | 管理仪表盘 | 管理员 | 统计总览、待办 |
| `/admin/equipment` | 装备管理 | 管理员 | 分类、库存、损坏登记 |
| `/admin/inventory` | 库存管理 | 管理员 | 出入库、巡检、SKU |
| `/admin/orders` | 订单管理 | 管理员 | 审核、逾期、赔付核算 |
| `/admin/team-building` | 团建管理 | 管理员 | 线路、活动、名单 |
| `/admin/marketing` | 营销中心 | 运营 | 优惠券、套餐定价 |

### 3.2 后端 API 路由 (端口 8691)

| Method | Path | 模块 | 说明 |
|--------|------|------|------|
| POST | `/api/auth/login` | 认证 | 登录 |
| POST | `/api/auth/register` | 认证 | 注册 |
| GET | `/api/equipment/categories` | 装备 | 分类列表 |
| GET | `/api/equipment` | 装备 | 装备列表(含筛选) |
| GET | `/api/equipment/:id` | 装备 | 装备详情 |
| GET | `/api/equipment/:id/availability` | 装备 | 指定日期库存查询 |
| POST | `/api/equipment` | 装备 | 新增装备(管理员) |
| PUT | `/api/equipment/:id` | 装备 | 更新装备(管理员) |
| POST | `/api/equipment/:id/damage` | 装备 | 损坏登记(管理员) |
| GET | `/api/inventory/stats` | 库存 | 库存实时统计 |
| POST | `/api/inventory/:id/inspection` | 库存 | 设备巡检登记 |
| GET | `/api/team/routes` | 团建 | 线路列表 |
| GET | `/api/team/activities` | 团建 | 活动列表 |
| POST | `/api/team/activities/:id/enroll` | 团建 | 活动报名 |
| GET | `/api/team/activities/:id/roster` | 团建 | 活动名单 |
| POST | `/api/team/activities/:id/confirm` | 团建 | 成行确认(联动订单) |
| GET | `/api/orders` | 订单 | 订单列表 |
| POST | `/api/orders/preview` | 订单 | 订单试算(计价+校验) |
| POST | `/api/orders` | 订单 | 创建订单(含锁+限流) |
| PATCH | `/api/orders/:id/status` | 订单 | 订单状态流转 |
| POST | `/api/orders/:id/return` | 订单 | 归还申请 |
| POST | `/api/orders/:id/compensate` | 订单 | 赔付核算 |
| GET | `/api/admin/stats/overview` | 管理 | 仪表盘统计 |
| GET | `/api/admin/orders/overdue` | 管理 | 逾期订单列表 |

---

## 4. API 核心数据结构

```typescript
// ========== 通用枚举 ==========
enum OrderStatus {
  PENDING_PAYMENT = 'pending_payment',   // 待支付
  PAID = 'paid',                          // 已支付
  RENTING = 'renting',                    // 租用中
  PENDING_RETURN = 'pending_return',      // 待归还
  INSPECTING = 'inspecting',              // 巡检中
  COMPENSATING = 'compensating',          // 赔付中
  COMPLETED = 'completed',                // 已完成
  CANCELLED = 'cancelled',                // 已取消
  REFUNDED = 'refunded',                  // 已退款
}

enum ActivityStatus {
  RECRUITING = 'recruiting',    // 招募中
  CONFIRMED = 'confirmed',      // 已成行
  CANCELLED = 'cancelled',      // 已取消
  COMPLETED = 'completed',      // 已完成
}

enum DamageLevel {
  NONE = 'none',
  MINOR = 'minor',       // 轻微 - 10%原价
  MODERATE = 'moderate', // 中度 - 40%原价
  SEVERE = 'severe',     // 严重 - 80%原价
  TOTAL = 'total',       // 报废 - 100%原价
}

// ========== 装备相关 ==========
interface EquipmentCategory {
  id: number;
  name: string;
  icon: string;
  parentId: number | null;
  sort: number;
}

interface EquipmentSKU {
  id: number;
  equipmentId: number;
  specName: string;      // 如 "4人帐篷"
  totalStock: number;    // 总库存
  availableStock: number; // 可用库存(实时)
  dailyPrice: number;    // 日租金
  deposit: number;       // 押金
  originalPrice: number; // 原价(用于赔付计算)
}

interface Equipment {
  id: number;
  categoryId: number;
  name: string;
  description: string;
  images: string[];
  brand: string;
  skus: EquipmentSKU[];
}

interface DamageRecord {
  id: number;
  skuId: number;
  orderId: number | null;
  level: DamageLevel;
  description: string;
  images: string[];
  reportedBy: number;
  createdAt: string;
}

// ========== 团建相关 ==========
interface TeamRoute {
  id: number;
  name: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  days: number;
  description: string;
  itinerary: Array<{ day: number; title: string; content: string }>;
  basePrice: number;
  minGroupSize: number;
  maxGroupSize: number;
}

interface TeamActivity {
  id: number;
  routeId: number;
  startDate: string;
  endDate: string;
  minPeople: number;
  maxPeople: number;
  enrolledCount: number;
  status: ActivityStatus;
  deadline: string;  // 报名截止
}

interface Enrollment {
  id: number;
  activityId: number;
  orderId: number;
  contactName: string;
  contactPhone: string;
  participants: Participant[];
}

interface Participant {
  name: string;
  idCard: string;
  phone: string;
  emergencyContact: string;
}

// ========== 订单相关 ==========
interface OrderItem {
  type: 'rental' | 'team_package' | 'individual_rental';
  skuId?: number;
  activityId?: number;
  packageId?: number;
  quantity: number;
  startDate: string;
  endDate: string;
  days: number;
  unitPrice: number;
  subtotal: number;
}

interface DiscountApplied {
  couponId?: number;
  packageId?: number;
  description: string;
  amount: number;
}

interface PaymentSplit {
  depositAmount: number;     // 定金(首付)
  finalAmount: number;       // 尾款
  depositPaid: boolean;
  finalPaid: boolean;
}

interface Order {
  id: string;
  userId: number;
  orderNo: string;
  items: OrderItem[];
  totalAmount: number;       // 总金额(优惠后)
  discountAmount: number;    // 优惠总额
  discounts: DiscountApplied[];
  paymentSplit: PaymentSplit;
  rentalDepositTotal: number; // 装备押金合计
  status: OrderStatus;
  compensationAmount: number; // 赔付金额(如有)
  createdAt: string;
  updatedAt: string;
}

// ========== 库存时段校验 ==========
interface AvailabilityRequest {
  skuId: number;
  startDate: string;
  endDate: string;
  quantity: number;
}

interface AvailabilityResult {
  available: boolean;
  conflictDates: string[];
  maxAvailable: number;
}

// ========== 计价试算 ==========
interface PricingRequest {
  items: OrderItem[];
  couponCode?: string;
  userId?: number;
  depositRatio?: number;    // 定金比例 默认 0.3
}

interface PricingResult {
  originalTotal: number;
  packageDiscount: number;
  couponDiscount: number;
  finalTotal: number;
  depositAmount: number;
  finalAmount: number;
  depositTotal: number;     // 装备押金
  breakdown: Array<{
    item: string;
    days: number;
    unitPrice: number;
    quantity: number;
    subtotal: number;
  }>;
}
```

---

## 5. 服务端架构分层

```mermaid
graph TB
    subgraph "入口层"
        R["Express Router"]
        RL["限流中间件 RateLimit"]
        AU["认证中间件 Auth"]
        VD["参数校验 Zod"]
    end
    subgraph "控制层 Controllers"
        C1["AuthCtrl"]
        C2["EquipmentCtrl"]
        C3["InventoryCtrl"]
        C4["OrderCtrl"]
        C5["TeamCtrl"]
        C6["AdminCtrl"]
    end
    subgraph "服务层 Services"
        S1["库存服务\nInventoryService"]
        S2["时段校验服务\nAvailabilityService"]
        S3["计价服务\nPricingService"]
        S4["订单服务\nOrderService"]
        S5["团建服务\nTeamService"]
        S6["状态机服务\nStateMachineService"]
        S7["赔付服务\nCompensationService"]
    end
    subgraph "数据访问层 Repositories"
        RP1["EquipmentRepo"]
        RP2["InventoryRepo"]
        RP3["OrderRepo"]
        RP4["TeamRepo"]
        RP5["UserRepo"]
    end
    subgraph "基础设施"
        DB["SQLite DB (data/)"]
        LK["内存锁 LockManager"]
        CA["TTL缓存 Cache"]
        LG["Winston Logger (logs/)"]
    end

    R --> RL --> AU --> VD
    VD --> C1 & C2 & C3 & C4 & C5 & C6
    C2 --> S1 & S2
    C4 --> S2 & S3 & S4 & S6
    C5 --> S5 & S6
    C3 --> S1 & S7
    C6 --> S1 & S4 & S5 & S7
    S1 & S2 & S3 & S4 & S5 & S6 & S7 --> RP1 & RP2 & RP3 & RP4 & RP5
    S4 --> LK & CA
    RP1 & RP2 & RP3 & RP4 & RP5 --> DB
    C1 & C2 & C3 & C4 & C5 & C6 --> LG
```

---

## 6. 数据模型

### 6.1 ER 图

```mermaid
erDiagram
    USER ||--o{ ORDER : places
    ORDER ||--|{ ORDER_ITEM : contains
    ORDER ||--o{ PAYMENT_RECORD : has
    EQUIPMENT_CATEGORY ||--o{ EQUIPMENT : contains
    EQUIPMENT ||--|{ EQUIPMENT_SKU : has
    EQUIPMENT_SKU ||--o{ INVENTORY_LEDGER : "tracks"
    EQUIPMENT_SKU ||--o{ DAMAGE_RECORD : "has"
    EQUIPMENT_SKU ||--o{ INSPECTION_RECORD : "inspected"
    ORDER_ITEM }o--|| EQUIPMENT_SKU : "rents"
    TEAM_ROUTE ||--o{ TEAM_ACTIVITY : "creates"
    TEAM_ACTIVITY ||--o{ ENROLLMENT : "has"
    ENROLLMENT ||--o{ PARTICIPANT : "lists"
    ENROLLMENT }o--|| ORDER : "linked to"
    PACKAGE ||--o{ PACKAGE_SKU_ITEM : includes
    COUPON ||--o{ ORDER_COUPON : "applied to"
    ORDER ||--o{ COMPENSATION : "has"

    USER {
        number id PK
        string phone UK
        string password_hash
        string nickname
        string role
        string company_name
        datetime created_at
    }

    EQUIPMENT_CATEGORY {
        number id PK
        string name
        string icon
        number parent_id FK
        number sort
    }

    EQUIPMENT {
        number id PK
        number category_id FK
        string name
        text description
        string images_json
        string brand
    }

    EQUIPMENT_SKU {
        number id PK
        number equipment_id FK
        string spec_name
        number total_stock
        number daily_price
        number deposit
        number original_price
    }

    ORDER {
        string id PK
        number user_id FK
        string order_no UK
        string items_json
        number total_amount
        number discount_amount
        string discounts_json
        string payment_split_json
        number rental_deposit_total
        string status
        number compensation_amount
        datetime created_at
        datetime updated_at
    }

    RENTAL_PERIOD {
        number id PK
        string order_id FK
        number sku_id FK
        date start_date
        date end_date
        number quantity
        string status
    }

    TEAM_ROUTE {
        number id PK
        string name
        number difficulty
        number days
        text itinerary_json
        number base_price
        number min_group_size
        number max_group_size
    }

    TEAM_ACTIVITY {
        number id PK
        number route_id FK
        date start_date
        date end_date
        number min_people
        number max_people
        number enrolled_count
        string status
        datetime deadline
    }

    ENROLLMENT {
        number id PK
        number activity_id FK
        string order_id FK
        string contact_name
        string contact_phone
        string participants_json
    }

    DAMAGE_RECORD {
        number id PK
        number sku_id FK
        string order_id FK
        string level
        text description
        string images_json
        number reported_by FK
        datetime created_at
    }

    INSPECTION_RECORD {
        number id PK
        number sku_id FK
        string order_id FK
        string status_result
        text notes
        string images_json
        number inspector_id FK
        datetime created_at
    }

    COMPENSATION {
        number id PK
        string order_id FK
        number sku_id FK
        string damage_level
        number amount
        string description
        string status
        datetime created_at
    }

    COUPON {
        number id PK
        string code UK
        string type
        number value
        number min_amount
        datetime valid_from
        datetime valid_to
        number used_count
        number max_count
    }

    PACKAGE {
        number id PK
        string name
        string type
        number min_people
        number discount_rate
        boolean stackable
        datetime valid_from
        datetime valid_to
    }
```

### 6.2 DDL 关键索引

```sql
-- 核心性能索引
CREATE INDEX idx_rental_period_dates ON rental_period(sku_id, start_date, end_date, status);
CREATE INDEX idx_orders_user_status ON user_order(user_id, status, created_at);
CREATE INDEX idx_team_activity_status ON team_activity(status, deadline);
CREATE UNIQUE INDEX idx_coupon_code ON coupon(code);

-- 库存时段冲突查询覆盖索引
CREATE INDEX idx_rental_sku_dates_covering 
ON rental_period(sku_id, start_date, end_date) 
INCLUDE (quantity, status);
```

---

## 7. 高并发与一致性保障设计

### 7.1 限流策略
| 维度 | 限流规则 | 时间窗口 |
|------|----------|----------|
| IP 全局 | 60 次/分钟 | 60s |
| 创建订单接口 | 10 次/分钟/用户 | 60s |
| 库存查询接口 | 120 次/分钟/IP | 60s |
| 登录接口 | 5 次/分钟/IP | 60s |

### 7.2 分布式锁（内存实现）
```
锁目标: skuId + date 粒度
获取: 下单前对涉及的每个 sku 的日期范围加排他锁
释放: 订单创建成功/失败后统一释放
超时: 锁 TTL = 30s，超时自动释放防死锁
等待: 自旋等待 3 次，间隔 100ms，失败返回"系统繁忙"
```

### 7.3 库存原子扣减
```sql
-- 乐观锁 + 条件更新保证原子性
UPDATE equipment_sku 
SET total_stock = total_stock - :quantity
WHERE id = :skuId 
  AND total_stock >= :quantity;
```

### 7.4 时段冲突校验（重叠检测算法）
```
给定: A.start, A.end (待预约), B.start, B.end (已存在)
冲突判定: A.start < B.end AND A.end > B.start
排除状态: status NOT IN ('cancelled', 'refunded')
SQL实现: 窗口日期展开 + 逐日聚合校验
```
