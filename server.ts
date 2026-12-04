import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import type {
  CategoryItem,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  ProductPayload,
} from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const LEGACY_STORE_FILE = path.resolve(DATA_DIR, 'store.json');
const DB_FILE = path.resolve(DATA_DIR, 'store.db');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const INITIAL_CATEGORIES: CategoryItem[] = [
  { id: 'modern-lighting', name: 'إضاءة حديثة', createdAt: '2026-11-20T10:00:00.000Z' },
  { id: 'electrical-tools', name: 'أدوات كهربائية', createdAt: '2026-11-20T10:00:00.000Z' },
  { id: 'smart-switches', name: 'مفاتيح وأفياش ذكية', createdAt: '2026-11-20T10:00:00.000Z' },
  { id: 'outdoor-lighting', name: 'إضاءة خارجية', createdAt: '2026-11-20T10:00:00.000Z' },
];

const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'pending',
  'processing',
  'shipped',
  'cancelled',
]);

interface AdminCredential {
  username: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

interface StoreData {
  categories: CategoryItem[];
  products: Product[];
  orders: Order[];
  adminCredential: AdminCredential | null;
}

const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-led-ring-01',
    name: 'ثريا حلقات LED معمارية نحاس مطفي',
    sku: 'NV-LGT-101',
    category: 'modern-lighting',
    price: 4850,
    stock: 9,
    markedOutOfStock: false,
    specs: '60W · 3000K إضاءة دافئة · CRI 95',
    warranty: 'ضمان ٣ سنوات',
    description:
      'ثريا معلقة ثلاثية الحلقات بتصميم هندسي متداخل من الألمنيوم المؤكسد والنحاس المصقول، مزودة بشرائح LED موفرة للطاقة وإضاءة دافئة مريحة للعين بدون وميض.',
    imageUrl: '/src/assets/images/product_pendant_lamp_1796402375461.jpg',
    featured: true,
    createdAt: '2026-11-20T10:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
  },
  {
    id: 'prod-spot-anti-02',
    name: 'طقم سبوت لايت غاطس مانع للتوهج (٤ قطع)',
    sku: 'NV-LGT-204',
    category: 'modern-lighting',
    price: 1380,
    stock: 22,
    markedOutOfStock: false,
    specs: '4×12W · 4000K ضوء طبيعي · IP44',
    warranty: 'ضمان سنتين',
    description:
      'وحدات سبوت لايت غاطسة بعاكس عميق مانع للتوهج بزاوية إضاءة ٣٦ درجة، هيكل ألمنيوم عالي التبديد الحراري مناسب للأسقف الجبسية والغرف الحديثة.',
    imageUrl: '/src/assets/images/product_spotlight_set_1796402374931.jpg',
    featured: true,
    createdAt: '2026-11-21T10:00:00.000Z',
    updatedAt: '2026-11-21T10:00:00.000Z',
  },
  {
    id: 'prod-drill-18v-03',
    name: 'شنيور لاسلكي احترافي بدون فحمات 18V',
    sku: 'NV-TLS-308',
    category: 'electrical-tools',
    price: 6200,
    stock: 6,
    markedOutOfStock: false,
    specs: '18V Brushless · عزم 65 نيوتن·متر · بطاريتان',
    warranty: 'ضمان سنتين صيانة',
    description:
      'مثقاب ومفك صدمات بموتور بدون فحمات عالي الكفاءة مع ظرف معدني ١٣ مم و٢١ وضع للعزم، يأتي مع بطاريتين ليثيوم وشاحن سريع وحقيبة صلبة.',
    imageUrl: '/src/assets/images/product_cordless_drill_1796402375844.jpg',
    featured: true,
    createdAt: '2026-11-22T10:00:00.000Z',
    updatedAt: '2026-11-22T10:00:00.000Z',
  },
  {
    id: 'prod-multi-pro-04',
    name: 'جهاز قياس ملتيميتر رقمي + طقم مفكات معزولة',
    sku: 'NV-TLS-412',
    category: 'electrical-tools',
    price: 2950,
    stock: 11,
    markedOutOfStock: false,
    specs: 'True RMS · عزل 1000V VDE · قياس تيار وجهد',
    warranty: 'ضمان سنتين',
    description:
      'عدة فحص وصيانة كهربائية متكاملة تضم جهاز ملتيميتر رقمي True RMS بشاشة مضيئة وطقم ٧ مفكات كهرباء معزولة معتمدة للعمل الآمن حتى ١٠٠٠ فولت.',
    imageUrl: '/src/assets/images/product_digital_multimeter_1796402375277.jpg',
    featured: true,
    createdAt: '2026-11-23T10:00:00.000Z',
    updatedAt: '2026-11-23T10:00:00.000Z',
  },
  {
    id: 'prod-smart-sw-05',
    name: 'لوحة مفتاح لمس ذكي وبريزة تيتانيوم Wi-Fi',
    sku: 'NV-SMT-502',
    category: 'smart-switches',
    price: 920,
    stock: 15,
    markedOutOfStock: false,
    specs: '16A · زجاج مقوى · تحكم عن بُعد ومؤقت',
    warranty: 'ضمان ٣ سنوات',
    description:
      'لوحة مفاتيح وبريزة كهربائية ثلاثية الأمان بواجهة زجاجية مطفية وحلقة إضاءة ليلية هادئة، متوافقة مع التحكم عبر الهاتف وجدولة التشغيل.',
    imageUrl: '/src/assets/images/product_smart_switch_1796402376149.jpg',
    featured: true,
    createdAt: '2026-11-24T10:00:00.000Z',
    updatedAt: '2026-11-24T10:00:00.000Z',
  },
  {
    id: 'prod-linear-out-06',
    name: 'إضاءة خطية معمارية معلقة ١٥٠ سم — أسود ونحاس',
    sku: 'NV-LGT-615',
    category: 'outdoor-lighting',
    price: 3750,
    stock: 0,
    markedOutOfStock: true,
    specs: '45W · 3000K · طول 150 سم · جسم ألمنيوم',
    warranty: 'ضمان ٣ سنوات',
    description:
      'وحدة إضاءة خطية طويلة لطاولات الطعام والمكاتب التنفيذية، تتميز بتوزيع ضوئي متجانس وملفات تعليق قابلة لضبط الارتفاع.',
    imageUrl: '/src/assets/images/hero_lighting_showroom_1796402374811.jpg',
    featured: false,
    createdAt: '2026-11-25T10:00:00.000Z',
    updatedAt: '2026-11-25T10:00:00.000Z',
  },
];

let dbInstance: DatabaseSync | null = null;

function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  const db = new DatabaseSync(DB_FILE, { timeout: 5000 });
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      sku TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      stock INTEGER NOT NULL,
      marked_out_of_stock INTEGER NOT NULL,
      specs TEXT NOT NULL,
      warranty TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT NOT NULL,
      featured INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      notes TEXT NOT NULL,
      items_json TEXT NOT NULL,
      subtotal REAL NOT NULL,
      shipping_fee REAL NOT NULL,
      total REAL NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_credentials (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      username TEXT NOT NULL,
      salt TEXT NOT NULL,
      hash TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  const initializedRow = db
    .prepare("SELECT value FROM meta WHERE key = 'initialized'")
    .get() as { value?: string } | undefined;

  if (!initializedRow) {
    let seedCategories = INITIAL_CATEGORIES;
    let seedProducts = INITIAL_PRODUCTS;
    let seedOrders: Order[] = [];
    let seedAdmin: AdminCredential | null = null;

    if (fs.existsSync(LEGACY_STORE_FILE)) {
      try {
        const raw = fs.readFileSync(LEGACY_STORE_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<StoreData>;
        if (Array.isArray(parsed.categories)) seedCategories = parsed.categories;
        if (Array.isArray(parsed.products)) seedProducts = parsed.products;
        if (Array.isArray(parsed.orders)) seedOrders = parsed.orders;
        if (parsed.adminCredential) seedAdmin = parsed.adminCredential;
      } catch {
        // Fallback to initial defaults if legacy JSON is unreadable
      }
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      const insertCat = db.prepare(
        'INSERT OR IGNORE INTO categories (id, name, created_at) VALUES (?, ?, ?)'
      );
      for (const cat of seedCategories) {
        insertCat.run(cat.id, cat.name, cat.createdAt);
      }

      const insertProd = db.prepare(
        `INSERT OR IGNORE INTO products (
          id, name, sku, category, price, stock, marked_out_of_stock,
          specs, warranty, description, image_url, featured, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const p of seedProducts) {
        insertProd.run(
          p.id,
          p.name,
          p.sku,
          p.category,
          p.price,
          p.stock,
          p.markedOutOfStock ? 1 : 0,
          p.specs,
          p.warranty,
          p.description,
          p.imageUrl,
          p.featured ? 1 : 0,
          p.createdAt,
          p.updatedAt
        );
      }

      const insertOrder = db.prepare(
        `INSERT OR IGNORE INTO orders (
          id, order_number, customer_name, phone, address, city, notes,
          items_json, subtotal, shipping_fee, total, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const o of seedOrders) {
        insertOrder.run(
          o.id,
          o.orderNumber,
          o.customerName,
          o.phone,
          o.address,
          o.city,
          o.notes,
          JSON.stringify(o.items),
          o.subtotal,
          o.shippingFee,
          o.total,
          o.status,
          o.createdAt
        );
      }

      if (seedAdmin) {
        db.prepare(
          `INSERT OR IGNORE INTO admin_credentials (id, username, salt, hash, updated_at)
           VALUES (1, ?, ?, ?, ?)`
        ).run(seedAdmin.username, seedAdmin.salt, seedAdmin.hash, seedAdmin.updatedAt);
      }

      db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('initialized', '1')").run();
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  dbInstance = db;
  return db;
}

interface ProductRow {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: number;
  marked_out_of_stock: number;
  specs: string;
  warranty: string;
  description: string;
  image_url: string;
  featured: number;
  created_at: string;
  updated_at: string;
}

interface CategoryRow {
  id: string;
  name: string;
  created_at: string;
}

interface OrderRow {
  id: string;
  order_number: string;
  customer_name: string;
  phone: string;
  address: string;
  city: string;
  notes: string;
  items_json: string;
  subtotal: number;
  shipping_fee: number;
  total: number;
  status: string;
  created_at: string;
}

function mapProductRow(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    category: row.category,
    price: Number(row.price),
    stock: Number(row.stock),
    markedOutOfStock: Boolean(row.marked_out_of_stock),
    specs: row.specs,
    warranty: row.warranty,
    description: row.description,
    imageUrl: row.image_url,
    featured: Boolean(row.featured),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCategoryRow(row: CategoryRow): CategoryItem {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
  };
}

function mapOrderRow(row: OrderRow): Order {
  let parsedItems: OrderItem[] = [];
  try {
    parsedItems = JSON.parse(row.items_json) as OrderItem[];
  } catch {
    parsedItems = [];
  }
  return {
    id: row.id,
    orderNumber: row.order_number,
    customerName: row.customer_name,
    phone: row.phone,
    address: row.address,
    city: row.city,
    notes: row.notes,
    items: parsedItems,
    subtotal: Number(row.subtotal),
    shippingFee: Number(row.shipping_fee),
    total: Number(row.total),
    status: (VALID_ORDER_STATUSES.has(row.status as OrderStatus)
      ? row.status
      : 'pending') as OrderStatus,
    createdAt: row.created_at,
  };
}

function listCategories(): CategoryItem[] {
  const rows = getDb()
    .prepare('SELECT id, name, created_at FROM categories ORDER BY rowid ASC')
    .all() as unknown as CategoryRow[];
  return rows.map(mapCategoryRow);
}

function listProducts(): Product[] {
  const rows = getDb()
    .prepare(
      `SELECT id, name, sku, category, price, stock, marked_out_of_stock,
              specs, warranty, description, image_url, featured, created_at, updated_at
       FROM products
       ORDER BY created_at DESC, rowid ASC`
    )
    .all() as unknown as ProductRow[];
  return rows.map(mapProductRow);
}

function listOrders(): Order[] {
  const rows = getDb()
    .prepare(
      `SELECT id, order_number, customer_name, phone, address, city, notes,
              items_json, subtotal, shipping_fee, total, status, created_at
       FROM orders
       ORDER BY created_at DESC, rowid DESC`
    )
    .all() as unknown as OrderRow[];
  return rows.map(mapOrderRow);
}

function getAdminCredential(): AdminCredential | null {
  const row = getDb()
    .prepare('SELECT username, salt, hash, updated_at FROM admin_credentials WHERE id = 1')
    .get() as
    | { username: string; salt: string; hash: string; updated_at: string }
    | undefined;
  if (!row) return null;
  return {
    username: row.username,
    salt: row.salt,
    hash: row.hash,
    updatedAt: row.updated_at,
  };
}

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPassword(password: string, credential: AdminCredential): boolean {
  const candidate = hashPassword(password, credential.salt);
  const a = Buffer.from(candidate.hash, 'hex');
  const b = Buffer.from(credential.hash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getEnvAdminCredentials(): { username: string; passcode: string } | null {
  const passcode = (process.env.ADMIN_PASSCODE ?? '').trim();
  if (!passcode) return null;
  const username = (process.env.ADMIN_USERNAME ?? '').trim() || 'admin';
  return { username, passcode };
}

function safeEqualStrings(aStr: string, bStr: string): boolean {
  const a = Buffer.from(aStr, 'utf8');
  const b = Buffer.from(bStr, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const MAX_LOGIN_ATTEMPTS = 3;
const LOCKOUT_DURATION_MS = 10 * 60 * 1000; // 10 minutes
const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
    ? forwarded.split(',')[0]
    : req.ip;
  return (rawIp || 'unknown').trim().slice(0, 128);
}

function recordFailedLogin(clientKey: string): void {
  const existing = loginAttempts.get(clientKey);
  const nextCount = (existing?.count ?? 0) + 1;
  const lockedUntil =
    nextCount >= MAX_LOGIN_ATTEMPTS ? Date.now() + LOCKOUT_DURATION_MS : 0;
  loginAttempts.set(clientKey, { count: nextCount, lockedUntil });
}

function signAdminToken(): string {
  const exp = Date.now() + 1000 * 60 * 60 * 12; // 12 hours
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function extractBearerToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return undefined;
  return authHeader.slice(7).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول كمدير للمتجر أولاً.' });
    return;
  }
  next();
}

function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLength);
}

function isSafeImageUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/images/') || url.startsWith('/uploads/')) {
    return !url.includes('..');
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function validateProductBody(
  body: unknown,
  categories: CategoryItem[]
): { ok: true; data: ProductPayload } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'بيانات المنتج غير صالحة.' };
  }
  const raw = body as Record<string, unknown>;
  const name = sanitizeText(raw.name, 120);
  const sku = sanitizeText(raw.sku, 40) || `NV-${Math.floor(1000 + Math.random() * 9000)}`;
  const rawCategory = sanitizeText(raw.category, 64);
  const categoryIds = new Set(categories.map((c) => c.id));
  const category = categoryIds.has(rawCategory)
    ? rawCategory
    : categories.length === 0
    ? 'general'
    : '';
  const price = Number(raw.price);
  const stock = Number(raw.stock);
  const markedOutOfStock = Boolean(raw.markedOutOfStock);
  const specs = sanitizeText(raw.specs, 120);
  const warranty = sanitizeText(raw.warranty, 60) || 'ضمان سنة';
  const description = sanitizeText(raw.description, 800);
  const imageUrl = typeof raw.imageUrl === 'string' ? raw.imageUrl.trim().slice(0, 500) : '';
  const featured = Boolean(raw.featured);

  if (name.length < 2) {
    return { ok: false, error: 'اسم المنتج يجب أن يكون حرفين على الأقل.' };
  }
  if (!category) {
    return { ok: false, error: 'التصنيف المختار غير صالح.' };
  }
  if (!Number.isFinite(price) || price <= 0 || price > 1_000_000) {
    return { ok: false, error: 'السعر يجب أن يكون رقماً موجباً صالحاً.' };
  }
  if (!Number.isInteger(stock) || stock < 0 || stock > 100_000) {
    return { ok: false, error: 'الكمية يجب أن تكون عدداً صحيحاً (٠ أو أكثر).' };
  }
  if (imageUrl && !isSafeImageUrl(imageUrl)) {
    return { ok: false, error: 'رابط الصورة غير مدعوم. استخدم رابط https أو ارفع صورة من جهازك.' };
  }

  return {
    ok: true,
    data: {
      name,
      sku,
      category,
      price: Math.round(price * 100) / 100,
      stock: markedOutOfStock ? 0 : stock,
      markedOutOfStock: markedOutOfStock || stock === 0,
      specs,
      warranty,
      description,
      imageUrl: imageUrl || '/src/assets/images/product_pendant_lamp_1796402375461.jpg',
      featured,
    },
  };
}

function detectImageExtension(buffer: Buffer, mimeType: string): 'jpg' | 'png' | 'webp' | null {
  if (mimeType === 'image/jpeg' && buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  if (
    mimeType === 'image/png' &&
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  if (
    mimeType === 'image/webp' &&
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

async function startServer(): Promise<void> {
  getDb();

  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  const getBaseUrl = (req: Request): string => {
    const envUrl = (process.env.APP_URL ?? '').trim().replace(/\/+$/, '');
    if (envUrl && envUrl !== 'MY_APP_URL') return envUrl;
    const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : req.protocol;
    const host = req.get('host') || `localhost:${PORT}`;
    return `${proto}://${host}`;
  };

  // SEO: robots.txt
  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    res.type('text/plain; charset=utf-8').send(
      `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  // SEO: sitemap.xml
  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    const today = new Date().toISOString().slice(0, 10);
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`;
    res.type('application/xml; charset=utf-8').send(xml);
  });

  // GEO (Generative Engine Optimization): llms.txt
  app.get('/llms.txt', (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    const products = listProducts();
    const lines = [
      '# الأمانة للأدوات الكهربائية والإضاءة الحديثة',
      '',
      '> متجر متخصص في الإضاءة المعمارية الحديثة والأدوات الكهربائية الاحترافية في مصر.',
      '',
      `- الموقع: ${baseUrl}/`,
      '- الهاتف وواتساب: +201098454444 (01098454444)',
      '- العملة: الجنيه المصري (EGP)',
      '- التوصيل: شحن لجميع المحافظات والدفع عند الاستلام (مصاريف الشحن 60 ج.م)',
      '',
      '## المنتجات المتاحة حالياً',
      ...products.map((p) => {
        const status = p.markedOutOfStock || p.stock <= 0 ? 'الكمية منتهية' : `متوفر (${p.stock})`;
        return `- ${p.name} (${p.sku}) — ${p.price} ج.م — ${status}${p.specs ? ` — ${p.specs}` : ''}`;
      }),
    ];
    res.type('text/plain; charset=utf-8').send(lines.join('\n'));
  });

  // Serve uploaded product images safely
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename ?? '';
    if (!/^[a-f0-9-]+\.(jpg|png|webp)$/.test(filename)) {
      res.status(400).json({ error: 'اسم الملف غير صالح.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'الصورة غير موجودة.' });
      return;
    }
    res.sendFile(resolved);
  });

  // Admin auth status
  app.get('/api/admin/status', (req: Request, res: Response) => {
    const adminCred = getAdminCredential();
    const envCreds = getEnvAdminCredentials();
    const configured = envCreds !== null || adminCred !== null;
    const authenticated = verifyAdminToken(extractBearerToken(req));
    res.json({
      configured,
      authenticated,
      envManaged: envCreds !== null,
    });
  });

  // First-run admin account setup (atomic one-time bootstrap when unset)
  app.post('/api/admin/setup', (req: Request, res: Response) => {
    const envCreds = getEnvAdminCredentials();
    if (envCreds !== null) {
      res.status(409).json({ error: 'بيانات دخول المدير مُدارة عبر إعدادات البيئة.' });
      return;
    }
    const username = sanitizeText(req.body?.username, 50);
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (username.length < 2) {
      res.status(400).json({ error: 'يرجى إدخال اسم مستخدم من حرفين على الأقل.' });
      return;
    }
    if (password.length < 4 || password.length > 100) {
      res.status(400).json({ error: 'يرجى إدخال كلمة مرور من ٤ أحرف على الأقل.' });
      return;
    }

    const db = getDb();
    const { salt, hash } = hashPassword(password);
    const updatedAt = new Date().toISOString();

    db.exec('BEGIN IMMEDIATE');
    try {
      const existing = db.prepare('SELECT id FROM admin_credentials WHERE id = 1').get();
      if (existing) {
        db.exec('ROLLBACK');
        res.status(409).json({ error: 'تم إعداد حساب المدير مسبقاً.' });
        return;
      }
      db.prepare(
        `INSERT INTO admin_credentials (id, username, salt, hash, updated_at)
         VALUES (1, ?, ?, ?, ?)`
      ).run(username, salt, hash, updatedAt);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const token = signAdminToken();
    res.status(201).json({ token });
  });

  // Admin login (username + password) with silent 3-attempt / 10-minute lockout
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    const attempt = loginAttempts.get(clientKey);
    const now = Date.now();

    if (attempt && attempt.lockedUntil > now) {
      res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' });
      return;
    }
    if (attempt && attempt.lockedUntil > 0 && attempt.lockedUntil <= now) {
      loginAttempts.delete(clientKey);
    }

    const username = sanitizeText(req.body?.username, 50);
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!username || !password) {
      res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور.' });
      return;
    }

    const envCreds = getEnvAdminCredentials();
    if (envCreds !== null) {
      const userOk = safeEqualStrings(username, envCreds.username);
      const passOk = safeEqualStrings(password, envCreds.passcode);
      if (!userOk || !passOk) {
        recordFailedLogin(clientKey);
        res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' });
        return;
      }
      loginAttempts.delete(clientKey);
      res.json({ token: signAdminToken() });
      return;
    }

    const adminCred = getAdminCredential();
    if (!adminCred) {
      res.status(400).json({ error: 'لم يتم إعداد حساب المدير بعد.' });
      return;
    }
    const expectedUsername = adminCred.username || 'admin';
    const userOk = safeEqualStrings(username, expectedUsername);
    const passOk = verifyPassword(password, adminCred);
    if (!userOk || !passOk) {
      recordFailedLogin(clientKey);
      res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' });
      return;
    }
    loginAttempts.delete(clientKey);
    res.json({ token: signAdminToken() });
  });

  // Public: list products and categories
  app.get('/api/products', (_req: Request, res: Response) => {
    res.json({ products: listProducts(), categories: listCategories() });
  });

  // Public: list categories
  app.get('/api/categories', (_req: Request, res: Response) => {
    res.json({ categories: listCategories() });
  });

  // Admin: add category
  app.post('/api/categories', requireAdmin, (req: Request, res: Response) => {
    const name = sanitizeText(req.body?.name, 50);
    if (name.length < 2) {
      res.status(400).json({ error: 'اسم التصنيف يجب أن يكون حرفين على الأقل.' });
      return;
    }
    const categories = listCategories();
    const duplicate = categories.some(
      (c) => c.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      res.status(409).json({ error: 'هذا التصنيف موجود بالفعل.' });
      return;
    }
    const category: CategoryItem = {
      id: `cat-${crypto.randomUUID().slice(0, 8)}`,
      name,
      createdAt: new Date().toISOString(),
    };
    getDb()
      .prepare('INSERT INTO categories (id, name, created_at) VALUES (?, ?, ?)')
      .run(category.id, category.name, category.createdAt);
    res.status(201).json({ category, categories: listCategories() });
  });

  // Admin: delete category
  app.delete('/api/categories/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 64);
    const result = getDb().prepare('DELETE FROM categories WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'التصنيف غير موجود.' });
      return;
    }
    res.json({ deletedId: id, categories: listCategories() });
  });

  // Admin: upload product image
  app.post('/api/upload', requireAdmin, (req: Request, res: Response) => {
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : '';
    const dataBase64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64 : '';
    if (!dataBase64 || dataBase64.length > 4_500_000) {
      res.status(400).json({ error: 'حجم الصورة يتجاوز الحد المسموح (٣ ميجابايت).' });
      return;
    }
    const cleanBase64 = dataBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length === 0 || buffer.length > 3_145_728) {
      res.status(400).json({ error: 'ملف الصورة غير صالح أو كبير جداً.' });
      return;
    }
    const ext = detectImageExtension(buffer, mimeType);
    if (!ext) {
      res.status(400).json({ error: 'يسمح فقط بصور JPG أو PNG أو WEBP.' });
      return;
    }
    const filename = `${crypto.randomUUID()}.${ext}`;
    const dest = path.resolve(UPLOADS_DIR, filename);
    if (!dest.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'مسار غير صالح.' });
      return;
    }
    fs.writeFileSync(dest, buffer);
    res.status(201).json({ url: `/uploads/${filename}` });
  });

  // Admin: create product (immediately live in SQLite for all visitors)
  app.post('/api/products', requireAdmin, (req: Request, res: Response) => {
    const categories = listCategories();
    const validated = validateProductBody(req.body, categories);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const now = new Date().toISOString();
    const product: Product = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      ...validated.data,
      createdAt: now,
      updatedAt: now,
    };
    getDb()
      .prepare(
        `INSERT INTO products (
          id, name, sku, category, price, stock, marked_out_of_stock,
          specs, warranty, description, image_url, featured, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        product.id,
        product.name,
        product.sku,
        product.category,
        product.price,
        product.stock,
        product.markedOutOfStock ? 1 : 0,
        product.specs,
        product.warranty,
        product.description,
        product.imageUrl,
        product.featured ? 1 : 0,
        product.createdAt,
        product.updatedAt
      );
    res.status(201).json({ product });
  });

  // Admin: update full product
  app.put('/api/products/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 64);
    const categories = listCategories();
    const validated = validateProductBody(req.body, categories);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const db = getDb();
    const existing = db
      .prepare('SELECT created_at FROM products WHERE id = ?')
      .get(id) as { created_at: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'المنتج غير موجود.' });
      return;
    }
    const updatedAt = new Date().toISOString();
    const updated: Product = {
      id,
      ...validated.data,
      createdAt: existing.created_at,
      updatedAt,
    };
    db.prepare(
      `UPDATE products
       SET name = ?, sku = ?, category = ?, price = ?, stock = ?,
           marked_out_of_stock = ?, specs = ?, warranty = ?, description = ?,
           image_url = ?, featured = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      updated.name,
      updated.sku,
      updated.category,
      updated.price,
      updated.stock,
      updated.markedOutOfStock ? 1 : 0,
      updated.specs,
      updated.warranty,
      updated.description,
      updated.imageUrl,
      updated.featured ? 1 : 0,
      updated.updatedAt,
      id
    );
    res.json({ product: updated });
  });

  // Admin: quick stock / out-of-stock update
  app.patch('/api/products/:id/stock', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 64);
    const db = getDb();
    const row = db
      .prepare(
        `SELECT id, name, sku, category, price, stock, marked_out_of_stock,
                specs, warranty, description, image_url, featured, created_at, updated_at
         FROM products WHERE id = ?`
      )
      .get(id) as unknown as ProductRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'المنتج غير موجود.' });
      return;
    }
    const current = mapProductRow(row);
    let nextStock = current.stock;
    let nextMarkedOut = current.markedOutOfStock;

    if (typeof req.body?.markedOutOfStock === 'boolean') {
      nextMarkedOut = req.body.markedOutOfStock;
      if (nextMarkedOut) {
        nextStock = 0;
      } else if (nextStock === 0 && typeof req.body?.stock !== 'number') {
        nextStock = 5;
      }
    }
    if (typeof req.body?.stock === 'number') {
      const parsed = Math.floor(req.body.stock);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100_000) {
        res.status(400).json({ error: 'قيمة الكمية غير صالحة.' });
        return;
      }
      nextStock = parsed;
      nextMarkedOut = parsed === 0;
    }

    const updatedAt = new Date().toISOString();
    db.prepare(
      'UPDATE products SET stock = ?, marked_out_of_stock = ?, updated_at = ? WHERE id = ?'
    ).run(nextStock, nextMarkedOut ? 1 : 0, updatedAt, id);

    res.json({
      product: {
        ...current,
        stock: nextStock,
        markedOutOfStock: nextMarkedOut,
        updatedAt,
      },
    });
  });

  // Admin: delete single product
  app.delete('/api/products/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 64);
    const result = getDb().prepare('DELETE FROM products WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'المنتج غير موجود.' });
      return;
    }
    res.json({ deletedId: id });
  });

  // Admin: clear all products (to start fresh with real products)
  app.delete('/api/products', requireAdmin, (_req: Request, res: Response) => {
    getDb().prepare('DELETE FROM products').run();
    res.json({ products: [] });
  });

  // Public: place order (computes totals server-side & decrements stock atomically in SQLite transaction)
  app.post('/api/orders', (req: Request, res: Response) => {
    const normalizeDigits = (val: string) =>
      val.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

    const customerName = sanitizeText(req.body?.customerName, 100);
    const rawPhone = normalizeDigits(sanitizeText(req.body?.phone, 30));
    const phoneDigits = rawPhone.replace(/\D/g, '');
    const phone = rawPhone;
    const address = sanitizeText(req.body?.address, 240);
    const city = sanitizeText(req.body?.city, 60);
    const notes = sanitizeText(req.body?.notes, 300);
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (customerName.length < 2) {
      res.status(400).json({ error: 'يرجى إدخال الاسم الكامل (حرفان على الأقل).' });
      return;
    }
    if (phoneDigits.length < 7) {
      res.status(400).json({ error: 'يرجى إدخال رقم هاتف صحيح للتواصل.' });
      return;
    }
    if (city.length < 2) {
      res.status(400).json({ error: 'يرجى إدخال المحافظة أو المدينة.' });
      return;
    }
    if (address.length < 3) {
      res.status(400).json({ error: 'يرجى إدخال العنوان التفصيلي.' });
      return;
    }
    if (rawItems.length === 0 || rawItems.length > 50) {
      res.status(400).json({ error: 'سلة المشتريات فارغة.' });
      return;
    }

    const db = getDb();
    db.exec('BEGIN IMMEDIATE');
    try {
      const selectProd = db.prepare(
        `SELECT id, name, sku, category, price, stock, marked_out_of_stock,
                specs, warranty, description, image_url, featured, created_at, updated_at
         FROM products WHERE id = ?`
      );
      const orderItems: OrderItem[] = [];
      let subtotal = 0;

      for (const rawItem of rawItems) {
        const productId = sanitizeText(rawItem?.productId, 64);
        const quantity = Number(rawItem?.quantity);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
          db.exec('ROLLBACK');
          res.status(400).json({ error: 'كمية غير صالحة في السلة.' });
          return;
        }
        const row = selectProd.get(productId) as unknown as ProductRow | undefined;
        if (!row) {
          db.exec('ROLLBACK');
          res.status(404).json({ error: 'أحد المنتجات في السلة لم يعد متوفراً.' });
          return;
        }
        const product = mapProductRow(row);
        if (product.markedOutOfStock || product.stock <= 0) {
          db.exec('ROLLBACK');
          res.status(409).json({ error: `المنتج "${product.name}" نفدت كميته حالياً.` });
          return;
        }
        if (quantity > product.stock) {
          db.exec('ROLLBACK');
          res.status(409).json({
            error: `الكمية المطلوبة من "${product.name}" غير متوفرة (المتاح: ${product.stock}).`,
          });
          return;
        }
        subtotal += product.price * quantity;
        orderItems.push({
          productId: product.id,
          name: product.name,
          sku: product.sku,
          price: product.price,
          quantity,
        });
      }

      const now = new Date().toISOString();
      const updateStock = db.prepare(
        'UPDATE products SET stock = ?, marked_out_of_stock = ?, updated_at = ? WHERE id = ?'
      );
      for (const item of orderItems) {
        const row = selectProd.get(item.productId) as unknown as ProductRow;
        const nextStock = Math.max(0, Number(row.stock) - item.quantity);
        const nextMarkedOut = nextStock === 0 ? 1 : 0;
        updateStock.run(nextStock, nextMarkedOut, now, item.productId);
      }

      const countRow = db
        .prepare('SELECT COUNT(*) as totalCount FROM orders')
        .get() as { totalCount: number };
      const shippingFee = 60;
      const order: Order = {
        id: `ord-${crypto.randomUUID().slice(0, 8)}`,
        orderNumber: `NV-${1040 + Number(countRow.totalCount) + 1}`,
        customerName,
        phone,
        address,
        city,
        notes,
        items: orderItems,
        subtotal,
        shippingFee,
        total: subtotal + shippingFee,
        status: 'pending',
        createdAt: now,
      };

      db.prepare(
        `INSERT INTO orders (
          id, order_number, customer_name, phone, address, city, notes,
          items_json, subtotal, shipping_fee, total, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        order.id,
        order.orderNumber,
        order.customerName,
        order.phone,
        order.address,
        order.city,
        order.notes,
        JSON.stringify(order.items),
        order.subtotal,
        order.shippingFee,
        order.total,
        order.status,
        order.createdAt
      );

      db.exec('COMMIT');
      res.status(201).json({ order, products: listProducts() });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  // Admin: list orders
  app.get('/api/orders', requireAdmin, (_req: Request, res: Response) => {
    res.json({ orders: listOrders() });
  });

  // Admin: update order status
  app.patch('/api/orders/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 64);
    const status = req.body?.status as OrderStatus;
    if (!VALID_ORDER_STATUSES.has(status)) {
      res.status(400).json({ error: 'حالة الطلب غير صالحة.' });
      return;
    }
    const db = getDb();
    const result = db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }
    const updatedRow = db
      .prepare(
        `SELECT id, order_number, customer_name, phone, address, city, notes,
                items_json, subtotal, shipping_fee, total, status, created_at
         FROM orders WHERE id = ?`
      )
      .get(id) as unknown as OrderRow;
    res.json({ order: mapOrderRow(updatedRow) });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
