import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const dataDir = path.resolve(__dirname, '../../data')
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

const dbPath = path.join(dataDir, 'rental.db')
const db = new Database(dbPath)

db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_account (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      nickname TEXT,
      role TEXT DEFAULT 'user',
      company_name TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS equipment_category (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      icon TEXT,
      parent_id INTEGER,
      sort INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS equipment (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER,
      name TEXT NOT NULL,
      description TEXT,
      images_json TEXT DEFAULT '[]',
      brand TEXT,
      FOREIGN KEY (category_id) REFERENCES equipment_category(id)
    );

    CREATE TABLE IF NOT EXISTS equipment_sku (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      equipment_id INTEGER NOT NULL,
      spec_name TEXT NOT NULL,
      total_stock INTEGER DEFAULT 0,
      daily_price REAL DEFAULT 0,
      deposit REAL DEFAULT 0,
      original_price REAL DEFAULT 0,
      status TEXT DEFAULT 'available',
      FOREIGN KEY (equipment_id) REFERENCES equipment(id)
    );

    CREATE TABLE IF NOT EXISTS user_order (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      order_no TEXT UNIQUE NOT NULL,
      items_json TEXT NOT NULL,
      total_amount REAL DEFAULT 0,
      discount_amount REAL DEFAULT 0,
      discounts_json TEXT DEFAULT '[]',
      payment_split_json TEXT NOT NULL,
      rental_deposit_total REAL DEFAULT 0,
      status TEXT DEFAULT 'pending_payment',
      compensation_amount REAL DEFAULT 0,
      actual_return_date TEXT,
      overdue_fee REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS rental_period (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL,
      sku_id INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      quantity INTEGER DEFAULT 1,
      status TEXT DEFAULT 'active',
      FOREIGN KEY (order_id) REFERENCES user_order(id),
      FOREIGN KEY (sku_id) REFERENCES equipment_sku(id)
    );

    CREATE TABLE IF NOT EXISTS team_route (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      difficulty INTEGER DEFAULT 1,
      days INTEGER DEFAULT 1,
      description TEXT,
      itinerary_json TEXT DEFAULT '[]',
      base_price REAL DEFAULT 0,
      min_group_size INTEGER DEFAULT 10,
      max_group_size INTEGER DEFAULT 50
    );

    CREATE TABLE IF NOT EXISTS team_activity (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      route_id INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      min_people INTEGER DEFAULT 10,
      max_people INTEGER DEFAULT 50,
      enrolled_count INTEGER DEFAULT 0,
      status TEXT DEFAULT 'recruiting',
      deadline TEXT NOT NULL,
      FOREIGN KEY (route_id) REFERENCES team_route(id)
    );

    CREATE TABLE IF NOT EXISTS enrollment (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      activity_id INTEGER NOT NULL,
      order_id TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      participants_json TEXT DEFAULT '[]',
      FOREIGN KEY (activity_id) REFERENCES team_activity(id),
      FOREIGN KEY (order_id) REFERENCES user_order(id)
    );

    CREATE TABLE IF NOT EXISTS damage_record (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku_id INTEGER,
      order_id TEXT,
      level TEXT DEFAULT 'none',
      description TEXT,
      images_json TEXT DEFAULT '[]',
      reported_by INTEGER,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS inspection_record (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku_id INTEGER,
      order_id TEXT,
      status_result TEXT,
      notes TEXT,
      images_json TEXT DEFAULT '[]',
      inspector_id INTEGER,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS compensation (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL,
      sku_id INTEGER,
      damage_level TEXT NOT NULL,
      amount REAL DEFAULT 0,
      description TEXT,
      status TEXT DEFAULT 'pending',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES user_order(id)
    );

    CREATE TABLE IF NOT EXISTS coupon (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT,
      type TEXT DEFAULT 'fixed',
      value REAL DEFAULT 0,
      min_amount REAL DEFAULT 0,
      valid_from TEXT,
      valid_to TEXT,
      used_count INTEGER DEFAULT 0,
      max_count INTEGER DEFAULT 9999,
      stackable INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS order_coupon (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      coupon_id INTEGER NOT NULL,
      order_id TEXT NOT NULL,
      used_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (coupon_id) REFERENCES coupon(id),
      FOREIGN KEY (order_id) REFERENCES user_order(id)
    );

    CREATE TABLE IF NOT EXISTS package (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT DEFAULT 'team_package',
      min_people INTEGER DEFAULT 5,
      discount_rate REAL DEFAULT 0.9,
      stackable INTEGER DEFAULT 0,
      valid_from TEXT,
      valid_to TEXT
    );

    CREATE TABLE IF NOT EXISTS inventory_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      before_stock INTEGER NOT NULL DEFAULT 0,
      after_stock INTEGER NOT NULL DEFAULT 0,
      reason TEXT,
      operator_id INTEGER,
      order_id TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (sku_id) REFERENCES equipment_sku(id)
    );

    CREATE INDEX IF NOT EXISTS idx_rental_period_dates ON rental_period(sku_id, start_date, end_date, status);
    CREATE INDEX IF NOT EXISTS idx_orders_user_status ON user_order(user_id, status, created_at);
    CREATE INDEX IF NOT EXISTS idx_team_activity_status ON team_activity(status, deadline);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_coupon_code ON coupon(code);
  `)
}

async function seedData(): Promise<void> {
  const dayjsModule = await import('dayjs')
  const dayjs = dayjsModule.default

  const userCount = db.prepare('SELECT COUNT(*) as cnt FROM user_account').get() as { cnt: number }
  if (userCount.cnt === 0) {
    const bcrypt = require('bcryptjs')
    const adminHash = bcrypt.hashSync('123456', 10)
    db.prepare(
      'INSERT INTO user_account (phone, password_hash, nickname, role) VALUES (?, ?, ?, ?)',
    ).run('admin', adminHash, '系统管理员', 'admin')
  }

  const skuCount = db.prepare('SELECT COUNT(*) as cnt FROM equipment_sku').get() as { cnt: number }
  if (skuCount.cnt === 0) {
    const equipStmt = db.prepare(
      'INSERT INTO equipment (category_id, name, description, images_json, brand) VALUES (?, ?, ?, ?, ?)',
    )
    const skuStmt = db.prepare(
      'INSERT INTO equipment_sku (equipment_id, spec_name, total_stock, daily_price, deposit, original_price) VALUES (?, ?, ?, ?, ?, ?)',
    )

    const items = [
      { name: '牧高笛冷山4帐篷', brand: '牧高笛', spec: '4人帐篷', stock: 50, price: 60, deposit: 300, original: 1200 },
      { name: '黑冰G700睡袋', brand: '黑冰', spec: '舒适温标-5度', stock: 100, price: 25, deposit: 150, original: 600 },
      { name: '挪客蛋巢防潮垫', brand: '挪客', spec: '加厚款', stock: 150, price: 10, deposit: 50, original: 180 },
      { name: 'BC登山杖', brand: 'Black Diamond', spec: '碳纤维三节', stock: 80, price: 15, deposit: 200, original: 800 },
      { name: '始祖鸟冲锋衣', brand: '始祖鸟', spec: 'Beta AR', stock: 30, price: 80, deposit: 1500, original: 6000 },
    ]

    for (const item of items) {
      const info = equipStmt.run(null, item.name, `${item.brand} ${item.spec}出租`, '[]', item.brand)
      skuStmt.run(info.lastInsertRowid, item.spec, item.stock, item.price, item.deposit, item.original)
    }
  }

  const routeCount = db.prepare('SELECT COUNT(*) as cnt FROM team_route').get() as { cnt: number }
  if (routeCount.cnt === 0) {
    const routeStmt = db.prepare(
      'INSERT INTO team_route (name, difficulty, days, description, itinerary_json, base_price, min_group_size, max_group_size) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    )
    const activityStmt = db.prepare(
      'INSERT INTO team_activity (route_id, start_date, end_date, min_people, max_people, enrolled_count, status, deadline) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    )

    const r1 = routeStmt.run(
      '徽杭古道徒步穿越',
      2,
      2,
      '经典入门徒步线路，穿越江南第一关，领略徽商古道风韵',
      JSON.stringify([
        { day: 1, title: '绩溪-江南第一关-黄毛培', content: '集合出发，徒步6km，入住农家' },
        { day: 2, title: '黄毛培-蓝天凹-永来村', content: '徒步8km，登顶蓝天凹，下午返程' },
      ]),
      599,
      15,
      40,
    )
    activityStmt.run(
      r1.lastInsertRowid,
      dayjs().add(14, 'day').format('YYYY-MM-DD'),
      dayjs().add(15, 'day').format('YYYY-MM-DD'),
      15,
      40,
      0,
      'recruiting',
      dayjs().add(10, 'day').format('YYYY-MM-DD HH:mm:ss'),
    )

    const r2 = routeStmt.run(
      '武功山金色草甸',
      3,
      3,
      '徒步天堂，十万草甸，云海日出，星辰漫天',
      JSON.stringify([
        { day: 1, title: '萍乡-东江村-绝望坡', content: '徒步8km，海拔上升1200m' },
        { day: 2, title: '绝望坡-金顶-发云界', content: '穿越核心区12km，宿金顶' },
        { day: 3, title: '发云界-龙山村', content: '徒步10km下山，返程' },
      ]),
      1299,
      20,
      50,
    )
    activityStmt.run(
      r2.lastInsertRowid,
      dayjs().add(21, 'day').format('YYYY-MM-DD'),
      dayjs().add(23, 'day').format('YYYY-MM-DD'),
      20,
      50,
      0,
      'recruiting',
      dayjs().add(17, 'day').format('YYYY-MM-DD HH:mm:ss'),
    )
  }

  const couponCount = db.prepare('SELECT COUNT(*) as cnt FROM coupon').get() as { cnt: number }
  if (couponCount.cnt === 0) {
    const couponStmt = db.prepare(
      'INSERT INTO coupon (code, name, type, value, min_amount, valid_from, valid_to, used_count, max_count, stackable) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    couponStmt.run(
      'NEW100',
      '新人专享100元券',
      'fixed',
      100,
      500,
      dayjs().format('YYYY-MM-DD HH:mm:ss'),
      dayjs().add(90, 'day').format('YYYY-MM-DD HH:mm:ss'),
      0,
      1000,
      0,
    )
    couponStmt.run(
      'VIP10',
      '会员9折券',
      'percent',
      0.1,
      0,
      dayjs().format('YYYY-MM-DD HH:mm:ss'),
      dayjs().add(30, 'day').format('YYYY-MM-DD HH:mm:ss'),
      0,
      500,
      1,
    )
  }

  const pkgCount = db.prepare('SELECT COUNT(*) as cnt FROM package').get() as { cnt: number }
  if (pkgCount.cnt === 0) {
    db.prepare(
      'INSERT INTO package (name, type, min_people, discount_rate, stackable, valid_from, valid_to) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run(
      '团建团购套餐',
      'team_package',
      10,
      0.85,
      1,
      dayjs().format('YYYY-MM-DD HH:mm:ss'),
      dayjs().add(365, 'day').format('YYYY-MM-DD HH:mm:ss'),
    )
  }
}

initSchema()
seedData().catch(() => {})

export default db
