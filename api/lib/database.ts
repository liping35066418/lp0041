import Database from 'better-sqlite3'
import path from 'path'
import { fileURLToPath } from 'url'
import bcrypt from 'bcryptjs'
import { logger } from './logger.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const DATA_DIR = path.resolve(__dirname, '../../data')
const DB_PATH = path.join(DATA_DIR, 'app.db')

let dbInstance: Database.Database | null = null

export function getDb(): Database.Database {
  if (!dbInstance) {
    dbInstance = new Database(DB_PATH)
    dbInstance.pragma('journal_mode = WAL')
    dbInstance.pragma('foreign_keys = ON')
    logger.info(`Database connected: ${DB_PATH}`)
    initializeDb(dbInstance)
    seedData(dbInstance)
  }
  return dbInstance
}

function initializeDb(db: Database.Database): void {
  const migration = db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        phone TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        nickname TEXT,
        role TEXT NOT NULL DEFAULT 'user',
        company_name TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS equipment_categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        icon TEXT,
        parent_id INTEGER,
        sort INTEGER DEFAULT 0,
        FOREIGN KEY (parent_id) REFERENCES equipment_categories(id)
      );

      CREATE TABLE IF NOT EXISTS equipment (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        images_json TEXT,
        brand TEXT,
        FOREIGN KEY (category_id) REFERENCES equipment_categories(id)
      );

      CREATE TABLE IF NOT EXISTS equipment_skus (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        equipment_id INTEGER NOT NULL,
        spec_name TEXT NOT NULL,
        total_stock INTEGER NOT NULL DEFAULT 0,
        daily_price REAL NOT NULL DEFAULT 0,
        deposit REAL NOT NULL DEFAULT 0,
        original_price REAL NOT NULL DEFAULT 0,
        FOREIGN KEY (equipment_id) REFERENCES equipment(id)
      );

      CREATE TABLE IF NOT EXISTS user_orders (
        id TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        order_no TEXT UNIQUE NOT NULL,
        items_json TEXT,
        total_amount REAL NOT NULL DEFAULT 0,
        discount_amount REAL NOT NULL DEFAULT 0,
        discounts_json TEXT,
        payment_split_json TEXT,
        rental_deposit_total REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending_payment',
        compensation_amount REAL NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS rental_periods (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id TEXT NOT NULL,
        sku_id INTEGER NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'active',
        FOREIGN KEY (order_id) REFERENCES user_orders(id),
        FOREIGN KEY (sku_id) REFERENCES equipment_skus(id)
      );

      CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id TEXT NOT NULL,
        type TEXT NOT NULL,
        sku_id INTEGER,
        activity_id INTEGER,
        package_id INTEGER,
        quantity INTEGER NOT NULL DEFAULT 1,
        start_date DATE,
        end_date DATE,
        days INTEGER,
        unit_price REAL NOT NULL DEFAULT 0,
        subtotal REAL NOT NULL DEFAULT 0,
        FOREIGN KEY (order_id) REFERENCES user_orders(id),
        FOREIGN KEY (sku_id) REFERENCES equipment_skus(id)
      );

      CREATE TABLE IF NOT EXISTS damage_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sku_id INTEGER NOT NULL,
        order_id TEXT,
        level TEXT NOT NULL,
        description TEXT,
        images_json TEXT,
        reported_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (sku_id) REFERENCES equipment_skus(id),
        FOREIGN KEY (reported_by) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS inspection_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sku_id INTEGER NOT NULL,
        order_id TEXT,
        status_result TEXT NOT NULL,
        notes TEXT,
        images_json TEXT,
        inspector_id INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (sku_id) REFERENCES equipment_skus(id),
        FOREIGN KEY (inspector_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS compensations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id TEXT NOT NULL,
        sku_id INTEGER,
        damage_level TEXT,
        amount REAL NOT NULL DEFAULT 0,
        description TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (order_id) REFERENCES user_orders(id),
        FOREIGN KEY (sku_id) REFERENCES equipment_skus(id)
      );

      CREATE TABLE IF NOT EXISTS team_routes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        difficulty INTEGER NOT NULL DEFAULT 1,
        days INTEGER NOT NULL DEFAULT 1,
        description TEXT,
        itinerary_json TEXT,
        base_price REAL NOT NULL DEFAULT 0,
        min_group_size INTEGER NOT NULL DEFAULT 5,
        max_group_size INTEGER NOT NULL DEFAULT 30
      );

      CREATE TABLE IF NOT EXISTS team_activities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        route_id INTEGER NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        min_people INTEGER NOT NULL DEFAULT 5,
        max_people INTEGER NOT NULL DEFAULT 30,
        enrolled_count INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'recruiting',
        deadline DATETIME,
        FOREIGN KEY (route_id) REFERENCES team_routes(id)
      );

      CREATE TABLE IF NOT EXISTS enrollments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        activity_id INTEGER NOT NULL,
        order_id TEXT,
        contact_name TEXT NOT NULL,
        contact_phone TEXT NOT NULL,
        participants_json TEXT,
        FOREIGN KEY (activity_id) REFERENCES team_activities(id),
        FOREIGN KEY (order_id) REFERENCES user_orders(id)
      );

      CREATE TABLE IF NOT EXISTS participants (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        enrollment_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        id_card TEXT,
        phone TEXT,
        emergency_contact TEXT,
        FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)
      );

      CREATE TABLE IF NOT EXISTS coupons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        type TEXT NOT NULL DEFAULT 'fixed',
        value REAL NOT NULL DEFAULT 0,
        min_amount REAL NOT NULL DEFAULT 0,
        valid_from DATETIME,
        valid_to DATETIME,
        used_count INTEGER NOT NULL DEFAULT 0,
        max_count INTEGER NOT NULL DEFAULT 100
      );

      CREATE TABLE IF NOT EXISTS packages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'team',
        min_people INTEGER NOT NULL DEFAULT 1,
        discount_rate REAL NOT NULL DEFAULT 1,
        stackable INTEGER NOT NULL DEFAULT 0,
        valid_from DATETIME,
        valid_to DATETIME
      );
    `)

    createIndexes(db)
  })

  try {
    migration()
    logger.info('Database schema initialized successfully')
  } catch (err) {
    logger.error('Database migration failed:', err)
    throw err
  }
}

function createIndexes(db: Database.Database): void {
  const indexes = [
    'CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone)',
    'CREATE INDEX IF NOT EXISTS idx_users_role ON users(role)',
    'CREATE INDEX IF NOT EXISTS idx_equipment_category ON equipment(category_id)',
    'CREATE INDEX IF NOT EXISTS idx_skus_equipment ON equipment_skus(equipment_id)',
    'CREATE INDEX IF NOT EXISTS idx_rental_period_dates ON rental_periods(sku_id, start_date, end_date, status)',
    'CREATE INDEX IF NOT EXISTS idx_rental_sku_dates_covering ON rental_periods(sku_id, start_date, end_date, quantity, status)',
    'CREATE INDEX IF NOT EXISTS idx_orders_user_status ON user_orders(user_id, status, created_at)',
    'CREATE INDEX IF NOT EXISTS idx_orders_status ON user_orders(status, created_at)',
    'CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id)',
    'CREATE INDEX IF NOT EXISTS idx_order_items_sku ON order_items(sku_id)',
    'CREATE INDEX IF NOT EXISTS idx_damage_sku ON damage_records(sku_id, created_at)',
    'CREATE INDEX IF NOT EXISTS idx_inspection_sku ON inspection_records(sku_id, created_at)',
    'CREATE INDEX IF NOT EXISTS idx_compensation_order ON compensations(order_id)',
    'CREATE INDEX IF NOT EXISTS idx_team_activity_status ON team_activities(status, deadline)',
    'CREATE INDEX IF NOT EXISTS idx_team_activity_route ON team_activities(route_id, start_date)',
    'CREATE INDEX IF NOT EXISTS idx_enrollments_activity ON enrollments(activity_id)',
    'CREATE INDEX IF NOT EXISTS idx_participants_enrollment ON participants(enrollment_id)',
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_coupon_code ON coupons(code)',
    'CREATE INDEX IF NOT EXISTS idx_coupons_valid ON coupons(valid_from, valid_to)',
    'CREATE INDEX IF NOT EXISTS idx_packages_valid ON packages(valid_from, valid_to)',
    'CREATE INDEX IF NOT EXISTS idx_equipment_categories_parent ON equipment_categories(parent_id)',
  ]

  for (const sql of indexes) {
    db.exec(sql)
  }
  logger.info('Database indexes created')
}

function seedData(db: Database.Database): void {
  const userCount = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number }
  if (userCount.cnt > 0) {
    logger.info('Seed data already exists, skipping')
    return
  }

  const seed = db.transaction(() => {
    seedUsers(db)
    seedCategories(db)
    seedEquipmentAndSkus(db)
    seedTeamRoutes(db)
    seedTeamActivities(db)
    seedCoupons(db)
  })

  try {
    seed()
    logger.info('Seed data inserted successfully')
  } catch (err) {
    logger.error('Seed data failed:', err)
    throw err
  }
}

function seedUsers(db: Database.Database): void {
  const hash = (pwd: string) => bcrypt.hashSync(pwd, 10)
  const insert = db.prepare(`
    INSERT INTO users (phone, password_hash, nickname, role, company_name)
    VALUES (?, ?, ?, ?, ?)
  `)

  insert.run('13800000001', hash('Admin@123'), '超级管理员', 'admin', null)
  insert.run('13800000002', hash('User@123'), '张三', 'user', null)
  insert.run('13800000003', hash('User@123'), '李四', 'user', '星辰科技有限公司')
}

function seedCategories(db: Database.Database): void {
  const insert = db.prepare(`
    INSERT INTO equipment_categories (name, icon, parent_id, sort)
    VALUES (?, ?, ?, ?)
  `)

  const categories: [string, string, number | null, number][] = [
    ['帐篷露营', '🏕️', null, 1],
    ['睡袋寝具', '🛏️', null, 2],
    ['户外服装', '🧥', null, 3],
    ['登山装备', '🥾', null, 4],
    ['炊具炉具', '🍳', null, 5],
    ['照明工具', '🔦', null, 6],
  ]

  for (const [name, icon, parentId, sort] of categories) {
    insert.run(name, icon, parentId, sort)
  }
}

function seedEquipmentAndSkus(db: Database.Database): void {
  const insertEquipment = db.prepare(`
    INSERT INTO equipment (category_id, name, description, images_json, brand)
    VALUES (?, ?, ?, ?, ?)
  `)
  const insertSku = db.prepare(`
    INSERT INTO equipment_skus (equipment_id, spec_name, total_stock, daily_price, deposit, original_price)
    VALUES (?, ?, ?, ?, ?, ?)
  `)

  const equipments = [
    { cat: 1, name: '速开自动帐篷', brand: 'NatureHike', desc: '3-4人自动速开，双层防雨，PU3000mm防水指数', imgs: '[]' },
    { cat: 1, name: '超轻徒步帐篷', brand: 'MSR', desc: '双人双层超轻，仅1.8kg，专业高山帐篷', imgs: '[]' },
    { cat: 1, name: '家庭大型帐篷', brand: 'Coleman', desc: '6-8人三室一厅，家庭露营首选', imgs: '[]' },
    { cat: 2, name: '羽绒睡袋', brand: 'BlackCrag', desc: '700蓬白鹅绒，舒适温度-10℃', imgs: '[]' },
    { cat: 2, name: '棉睡袋', brand: '探路者', desc: '中空棉填充，舒适温度5℃，可拼接', imgs: '[]' },
    { cat: 3, name: '三合一冲锋衣', brand: 'TheNorthFace', desc: 'GTX防水面料，可拆卸抓绒内胆', imgs: '[]' },
    { cat: 3, name: '速干T恤', brand: 'Arc\'teryx', desc: '吸湿排汗速干面料，UPF50+防晒', imgs: '[]' },
    { cat: 4, name: '专业登山靴', brand: 'Lowa', desc: 'Vibram大底，防水高帮，重装徒步', imgs: '[]' },
    { cat: 4, name: '登山杖套装', brand: 'BlackDiamond', desc: '碳纤维三节伸缩，防震减震', imgs: '[]' },
    { cat: 5, name: '户外炉具套装', brand: 'SnowPeak', desc: '轻量化钛合金炉头+套锅组合', imgs: '[]' },
    { cat: 6, name: '强光LED头灯', brand: 'Fenix', desc: '1200流明，IP68防水，可充电', imgs: '[]' },
    { cat: 6, name: '营地灯', brand: 'GoalZero', desc: '太阳能充电，三档调光，USB输出', imgs: '[]' },
  ]

  const skuSpecs: Array<[string, number, number, number, number, number]> = [
    ['2人款', 15, 2, 30, 50, 699],
    ['3人款', 20, 3, 45, 80, 999],
    ['4人款', 15, 4, 60, 100, 1499],
  ]

  for (const eq of equipments) {
    const result = insertEquipment.run(eq.cat, eq.name, eq.desc, eq.imgs, eq.brand)
    const equipmentId = result.lastInsertRowid as number

    const skuCount = equipmentId % 3 === 0 ? 2 : 3
    for (let i = 0; i < skuCount; i++) {
      const [spec, stock, _, price, deposit, orig] = skuSpecs[i % skuSpecs.length]
      const adjPrice = price * (1 + (equipmentId - 1) * 0.15)
      const adjDeposit = deposit * (1 + (equipmentId - 1) * 0.1)
      const adjOrig = orig * (1 + (equipmentId - 1) * 0.2)
      const stockNum: number = stock
      insertSku.run(
        equipmentId,
        `${eq.name.split(' ')[0]} ${spec}`,
        stockNum + i * 5,
        Math.round(adjPrice * 100) / 100,
        Math.round(adjDeposit * 100) / 100,
        Math.round(adjOrig * 100) / 100,
      )
    }
  }
}

function seedTeamRoutes(db: Database.Database): void {
  const insert = db.prepare(`
    INSERT INTO team_routes (name, difficulty, days, description, itinerary_json, base_price, min_group_size, max_group_size)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)

  const routes = [
    {
      name: '徽杭古道穿越',
      difficulty: 2,
      days: 2,
      desc: '经典入门级徒步路线，江南第一关，蓝天凹露营，领略徽商古道风采',
      itinerary: JSON.stringify([
        { day: 1, title: '绩溪-江南第一关-蓝天凹', content: '徒步12km，夜宿蓝天凹营地' },
        { day: 2, title: '蓝天凹-永来村-杭州', content: '徒步8km，下午返程' },
      ]),
      basePrice: 599,
      min: 10,
      max: 30,
    },
    {
      name: '武功山云海线',
      difficulty: 3,
      days: 3,
      desc: '十大非著名山峰，万亩高山草甸，星空云海日出',
      itinerary: JSON.stringify([
        { day: 1, title: '萍乡-东江村-发云界', content: '徒步10km，夜宿发云界客栈' },
        { day: 2, title: '发云界-绝望坡-金顶', content: '徒步14km，夜宿金顶帐篷' },
        { day: 3, title: '金顶日出-景区大门', content: '徒步6km，下午返程' },
      ]),
      basePrice: 1299,
      min: 8,
      max: 20,
    },
    {
      name: '四姑娘山二峰攀登',
      difficulty: 4,
      days: 5,
      desc: '5000米级入门雪山，专业向导带队，体验雪山攀登',
      itinerary: JSON.stringify([
        { day: 1, title: '成都-日隆镇', content: '车程6h，适应海拔3200m' },
        { day: 2, title: '日隆-打尖包-大本营', content: '徒步15km，海拔升至4200m' },
        { day: 3, title: '大本营-冲顶-下撤', content: '凌晨2点冲顶5276m，返回BC' },
        { day: 4, title: '大本营-日隆镇', content: '徒步下撤，休整' },
        { day: 5, title: '日隆镇-成都', content: '返程' },
      ]),
      basePrice: 3680,
      min: 6,
      max: 12,
    },
  ]

  for (const r of routes) {
    insert.run(r.name, r.difficulty, r.days, r.desc, r.itinerary, r.basePrice, r.min, r.max)
  }
}

function seedTeamActivities(db: Database.Database): void {
  const insert = db.prepare(`
    INSERT INTO team_activities (route_id, start_date, end_date, min_people, max_people, enrolled_count, status, deadline)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)

  const now = new Date()
  const activities = [
    { route: 1, startOffset: 14, endOffset: 15, min: 10, max: 30, enrolled: 6, status: 'recruiting', deadlineOffset: 10 },
    { route: 1, startOffset: 35, endOffset: 36, min: 10, max: 30, enrolled: 0, status: 'recruiting', deadlineOffset: 30 },
    { route: 2, startOffset: 21, endOffset: 23, min: 8, max: 20, enrolled: 12, status: 'confirmed', deadlineOffset: 7 },
    { route: 2, startOffset: 50, endOffset: 52, min: 8, max: 20, enrolled: 3, status: 'recruiting', deadlineOffset: 45 },
    { route: 3, startOffset: 60, endOffset: 64, min: 6, max: 12, enrolled: 0, status: 'recruiting', deadlineOffset: 55 },
  ]

  for (const a of activities) {
    const start = new Date(now.getTime() + a.startOffset * 86400000)
    const end = new Date(now.getTime() + a.endOffset * 86400000)
    const deadline = new Date(now.getTime() + a.deadlineOffset * 86400000)
    insert.run(
      a.route,
      start.toISOString().split('T')[0],
      end.toISOString().split('T')[0],
      a.min,
      a.max,
      a.enrolled,
      a.status,
      deadline.toISOString(),
    )
  }
}

function seedCoupons(db: Database.Database): void {
  const insert = db.prepare(`
    INSERT INTO coupons (code, type, value, min_amount, valid_from, valid_to, used_count, max_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)

  const now = new Date()
  const validFrom = now.toISOString()
  const validTo = new Date(now.getTime() + 180 * 86400000).toISOString()

  const coupons: [string, string, number, number, string, string, number, number][] = [
    ['NEW100', 'fixed', 100, 500, validFrom, validTo, 0, 500],
    ['VIP15', 'percent', 0.15, 1000, validFrom, validTo, 0, 100],
    ['TEAM500', 'fixed', 500, 3000, validFrom, validTo, 0, 50],
    ['SPRING200', 'fixed', 200, 1200, validFrom, validTo, 12, 200],
    ['FIRST50', 'fixed', 50, 200, validFrom, validTo, 34, 1000],
  ]

  for (const c of coupons) {
    insert.run(...c)
  }
}

export { DB_PATH }
