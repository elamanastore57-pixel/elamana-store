import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Edit3,
  FolderPlus,
  KeyRound,
  LogOut,
  Minus,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ADMIN_EMAIL, auth, googleProvider } from '../firebase';
import {
  clearAllProductsBatch,
  createCategory,
  deleteCategoryDoc,
  deleteProductDoc,
  importCatalogToFirestore,
  subscribeOrders,
  updateOrderStatusDoc,
  updateProductStockDoc,
} from '../services/firestoreStore';
import {
  ORDER_STATUS_LABELS,
  type CategoryItem,
  type Order,
  type OrderStatus,
  type Product,
} from '../types';
import { formatPrice, getCategoryName, isProductOutOfStock } from '../utils/format';
import { ProductFormModal } from './ProductFormModal';
import { ProductImage } from './ProductImage';

interface AdminDashboardProps {
  products: Product[];
  categories: CategoryItem[];
  authReady: boolean;
  isAdminAuthenticated: boolean;
  adminEmail: string | null;
  onBackToStore: () => void;
}

const DEFAULT_STARTER_CATEGORIES: CategoryItem[] = [
  { id: 'modern-lighting', name: 'إضاءة حديثة', createdAt: new Date().toISOString() },
  { id: 'electrical-tools', name: 'أدوات كهربائية', createdAt: new Date().toISOString() },
  { id: 'smart-switches', name: 'مفاتيح وأفياش ذكية', createdAt: new Date().toISOString() },
  { id: 'outdoor-lighting', name: 'إضاءة خارجية', createdAt: new Date().toISOString() },
];

const DEFAULT_STARTER_PRODUCTS: Product[] = [
  {
    id: 'prod-led-ring-01',
    name: 'ثريا حلقات LED معمارية نحاس مطفي',
    sku: 'AM-LGT-101',
    category: 'modern-lighting',
    price: 4850,
    stock: 9,
    markedOutOfStock: false,
    specs: '60W · 3000K إضاءة دافئة · CRI 95',
    warranty: 'ضمان ٣ سنوات',
    description:
      'ثريا معلقة ثلاثية الحلقات بتصميم هندسي متداخل من الألمنيوم المؤكسد والنحاس المصقول، مزودة بشرائح LED موفرة للطاقة.',
    imageUrl: '/src/assets/images/product_pendant_lamp_1796402375461.jpg',
    featured: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'prod-drill-18v-03',
    name: 'شنيور لاسلكي احترافي بدون فحمات 18V',
    sku: 'AM-TLS-308',
    category: 'electrical-tools',
    price: 6200,
    stock: 6,
    markedOutOfStock: false,
    specs: '18V Brushless · عزم 65 نيوتن·متر · بطاريتان',
    warranty: 'ضمان سنتين صيانة',
    description:
      'مثقاب ومفك صدمات بموتور بدون فحمات عالي الكفاءة مع بطاريتين ليثيوم وشاحن سريع وحقيبة صلبة.',
    imageUrl: '/src/assets/images/product_cordless_drill_1796402375844.jpg',
    featured: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export function AdminDashboard({
  products,
  categories,
  authReady,
  isAdminAuthenticated,
  adminEmail,
  onBackToStore,
}: AdminDashboardProps) {
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<'inventory' | 'categories' | 'orders'>(
    'inventory'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'in-stock' | 'out-of-stock'>('all');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [importing, setImporting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState('');

  // Dynamic category creation & deletion state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [confirmDeleteCategoryId, setConfirmDeleteCategoryId] = useState<string | null>(
    null
  );

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  useEffect(() => {
    if (!authReady || !isAdminAuthenticated || activeTab !== 'orders') return;
    setOrdersLoading(true);
    const unsub = subscribeOrders(
      (list) => {
        setOrders(list);
        setOrdersLoading(false);
      },
      () => {
        setOrdersLoading(false);
        setActionMessage('تعذر تحميل الطلبات من قاعدة البيانات.');
      }
    );
    return () => unsub();
  }, [authReady, isAdminAuthenticated, activeTab]);

  const stats = useMemo(() => {
    const outCount = products.filter((p) => isProductOutOfStock(p)).length;
    const inStockCount = products.length - outCount;
    return {
      total: products.length,
      inStock: inStockCount,
      outOfStock: outCount,
      categoriesCount: categories.length,
    };
  }, [products, categories]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const out = isProductOutOfStock(p);
      if (stockFilter === 'in-stock' && out) return false;
      if (stockFilter === 'out-of-stock' && !out) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        getCategoryName(categories, p.category).toLowerCase().includes(q)
      );
    });
  }, [products, categories, searchQuery, stockFilter]);

  const handleGoogleLogin = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const email = cred.user.email ?? '';
      if (!cred.user.emailVerified || email !== ADMIN_EMAIL) {
        await signOut(auth);
        setAuthError(
          `عذراً، هذا الحساب (${email || 'غير معروف'}) غير مصرح له بإدارة المتجر. يرجى الدخول بحساب المدير المعتمد (${ADMIN_EMAIL}).`
        );
      }
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('تم إغلاق نافذة تسجيل الدخول قبل الإتمام.');
      } else {
        setAuthError('تعذر تسجيل الدخول عبر جوجل، يرجى المحاولة مرة أخرى.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminLogout = async () => {
    await signOut(auth);
  };

  const handleQuickStockUpdate = async (
    product: Product,
    payload: { stock?: number; markedOutOfStock?: boolean }
  ) => {
    setBusyId(product.id);
    setActionMessage('');
    try {
      const nextOut =
        typeof payload.markedOutOfStock === 'boolean'
          ? payload.markedOutOfStock
          : (payload.stock ?? product.stock) === 0;
      const nextStock =
        typeof payload.stock === 'number'
          ? payload.stock
          : nextOut
          ? 0
          : product.stock === 0
          ? 5
          : product.stock;

      await updateProductStockDoc(product, nextStock, nextOut);
    } catch {
      setActionMessage('حدث خطأ أثناء تحديث المخزون.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    setBusyId(productId);
    setActionMessage('');
    try {
      await deleteProductDoc(productId);
      setConfirmDeleteId(null);
      setActionMessage('تم حذف المنتج من قاعدة البيانات.');
    } catch {
      setActionMessage('حدث خطأ أثناء حذف المنتج.');
    } finally {
      setBusyId(null);
    }
  };

  const handleClearAllProducts = async () => {
    setClearingAll(true);
    setActionMessage('');
    try {
      await clearAllProductsBatch(products);
      setConfirmClearAll(false);
      setActionMessage('تم حذف جميع المنتجات الحالية. يمكنك الآن إضافة منتجاتك الحقيقية.');
    } catch {
      setActionMessage('حدث خطأ أثناء تفريغ المنتجات.');
    } finally {
      setClearingAll(false);
    }
  };

  const handleImportPreviousOrStarterCatalog = async () => {
    setImporting(true);
    setActionMessage('');
    try {
      let sourceCategories = DEFAULT_STARTER_CATEGORIES;
      let sourceProducts = DEFAULT_STARTER_PRODUCTS;

      try {
        const res = await fetch('/api/products', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.categories) && data.categories.length > 0) {
            sourceCategories = data.categories;
          }
          if (Array.isArray(data.products) && data.products.length > 0) {
            sourceProducts = data.products;
          }
        }
      } catch {
        // Static hosting fallback uses default starter catalog
      }

      const result = await importCatalogToFirestore(sourceCategories, sourceProducts);
      setActionMessage(
        `تم نقل ${result.importedCategories} تصنيف و ${result.importedProducts} منتج إلى قاعدة بيانات Firebase بنجاح.`
      );
    } catch {
      setActionMessage('تعذر استيراد البيانات إلى قاعدة البيانات السحابية.');
    } finally {
      setImporting(false);
    }
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (trimmed.length < 2) {
      setActionMessage('اسم التصنيف يجب أن يكون حرفين على الأقل.');
      return;
    }
    if (categories.some((c) => c.name.trim().toLowerCase() === trimmed.toLowerCase())) {
      setActionMessage('هذا التصنيف موجود بالفعل.');
      return;
    }
    setCategoryBusy(true);
    setActionMessage('');
    try {
      const cat = await createCategory(trimmed);
      setNewCategoryName('');
      setActionMessage(`تمت إضافة تصنيف "${cat.name}" في قاعدة البيانات.`);
    } catch (err) {
      setActionMessage(
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'تعذر إضافة التصنيف.'
      );
    } finally {
      setCategoryBusy(false);
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    setCategoryBusy(true);
    setActionMessage('');
    try {
      await deleteCategoryDoc(categoryId);
      setConfirmDeleteCategoryId(null);
      setActionMessage('تم حذف التصنيف من المتجر.');
    } catch {
      setActionMessage('حدث خطأ أثناء حذف التصنيف.');
    } finally {
      setCategoryBusy(false);
    }
  };

  const handleOrderStatusChange = async (orderId: string, status: OrderStatus) => {
    try {
      await updateOrderStatusDoc(orderId, status);
    } catch {
      setActionMessage('تعذر تحديث حالة الطلب.');
    }
  };

  // Auth Gate — verified Google Admin Sign-In required on every entry
  if (!authReady || !isAdminAuthenticated) {
    return (
      <main className="max-w-[1280px] mx-auto px-3 sm:px-8 py-12 sm:py-14 pb-24">
        <div className="max-w-md mx-auto bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="space-y-2">
            <KeyRound className="w-7 h-7 text-[#DC2626] dark:text-[#FCA5A5]" strokeWidth={1.75} />
            <h1 className="text-xl font-bold text-[#1E3A8A] dark:text-white">
              دخول إدارة المتجر (Firebase)
            </h1>
            <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
              سجّل الدخول بحساب Google المعتمد للمالك في كل مرة لإدارة المنتجات والتصنيفات والطلبات بأمان تام.
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-[#450A0A]/60 border border-[#FECACA] dark:border-[#DC2626]/50 text-xs font-semibold text-[#DC2626] dark:text-[#FCA5A5]">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={!authReady || authBusy}
            onClick={handleGoogleLogin}
            className="w-full h-12 px-6 bg-[#1E3A8A] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer transition-colors"
          >
            {authBusy
              ? 'جاري التحقق عبر Google...'
              : 'تسجيل الدخول بحساب مدير المتجر (Google)'}
          </button>

          <button
            type="button"
            onClick={onBackToStore}
            className="w-full h-10 text-center text-xs font-semibold text-[#475569] dark:text-[#93C5FD] hover:text-[#1E3A8A] dark:hover:text-white cursor-pointer"
          >
            العودة إلى واجهة المتجر
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[1280px] mx-auto px-3 sm:px-8 py-6 sm:py-8 pb-24 space-y-6 sm:space-y-8">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F2952] dark:text-white">
            لوحة إدارة المنتجات والتصنيفات
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#BFDBFE] mt-1">
            متصل بقاعدة بيانات Firebase السحابية ({adminEmail}) — كل تعديل يظهر فوراً لجميع الزوار.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setFormModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 h-11 px-4 sm:px-5 bg-[#DC2626] text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-[#B91C1C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>إضافة منتج</span>
          </button>

          <div className="grid grid-cols-2 sm:flex gap-2">
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center justify-center h-11 px-3.5 bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#2B4C8C] text-[#1E3A8A] dark:text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-[#F8FAFC] dark:hover:bg-[#132B52] whitespace-nowrap shrink-0 cursor-pointer"
            >
              المتجر
            </button>

            <button
              type="button"
              onClick={handleAdminLogout}
              className="inline-flex items-center justify-center gap-1.5 h-11 px-3.5 bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#2B4C8C] text-[#475569] dark:text-[#CBD5E1] hover:text-[#DC2626] dark:hover:text-[#FCA5A5] text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </div>

      {/* Empty cloud database helper banner */}
      {products.length === 0 && categories.length === 0 && (
        <div className="bg-white dark:bg-[#0F2444] border border-[#93C5FD] dark:border-[#2B4C8C] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#1E3A8A] dark:text-[#93C5FD] font-bold text-sm">
              <Database className="w-4 h-4 text-[#DC2626] dark:text-[#FCA5A5]" />
              <span>قاعدة البيانات السحابية جاهزة وفارغة</span>
            </div>
            <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
              يمكنك البدء مباشرة بإضافة تصنيفاتك ومنتجاتك الحقيقية، أو استيراد البيانات السابقة إلى السحابة بضغطة واحدة.
            </p>
          </div>
          <button
            type="button"
            disabled={importing}
            onClick={handleImportPreviousOrStarterCatalog}
            className="h-10 px-4 bg-[#1E3A8A] text-white text-xs font-semibold rounded-lg hover:bg-[#1D4ED8] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {importing ? 'جاري الاستيراد...' : 'استيراد البيانات السابقة إلى السحابة'}
          </button>
        </div>
      )}

      {/* 4-column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl p-4 sm:p-5">
          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">إجمالي المنتجات</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white mt-1">
            {stats.total}
          </p>
        </div>
        <div className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl p-4 sm:p-5">
          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">متوفرة للبيع</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#1E3A8A] dark:text-[#93C5FD] mt-1">
            {stats.inStock}
          </p>
        </div>
        <div className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl p-4 sm:p-5">
          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">الكمية منتهية</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#DC2626] dark:text-[#FCA5A5] mt-1">
            {stats.outOfStock}
          </p>
        </div>
        <div className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl p-4 sm:p-5">
          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">التصنيفات النشطة</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white mt-1">
            {stats.categoriesCount}
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-3 border-b border-[#CBD5E1] dark:border-[#3B82F6]/30 pb-3">
        <div className="grid grid-cols-3 sm:flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`h-10 px-3 sm:px-4 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'inventory'
                ? 'bg-[#DC2626] text-white'
                : 'bg-white dark:bg-[#0F2444] text-[#0F172A] dark:text-[#E2E8F0] border border-[#CBD5E1] dark:border-[#1E3A8A] hover:bg-[#EFF6FF] dark:hover:bg-[#132B52]'
            }`}
          >
            المنتجات ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`h-10 px-3 sm:px-4 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'categories'
                ? 'bg-[#DC2626] text-white'
                : 'bg-white dark:bg-[#0F2444] text-[#0F172A] dark:text-[#E2E8F0] border border-[#CBD5E1] dark:border-[#1E3A8A] hover:bg-[#EFF6FF] dark:hover:bg-[#132B52]'
            }`}
          >
            التصنيفات ({categories.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`h-10 px-3 sm:px-4 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-[#DC2626] text-white'
                : 'bg-white dark:bg-[#0F2444] text-[#0F172A] dark:text-[#E2E8F0] border border-[#CBD5E1] dark:border-[#1E3A8A] hover:bg-[#EFF6FF] dark:hover:bg-[#132B52]'
            }`}
          >
            الطلبات
          </button>
        </div>

        {actionMessage && (
          <p className="text-xs font-semibold text-[#1E3A8A] dark:text-[#FDE047]">{actionMessage}</p>
        )}
      </div>

      {activeTab === 'inventory' ? (
        <div className="space-y-4">
          {/* Search, Stock Filter & Clear Products */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث في المنتجات أو الأكواد..."
                  className="w-full sm:w-80 h-11 pr-10 pl-3.5 text-sm text-[#0F172A] dark:text-white placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8] bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg focus:outline-none focus:border-[#DC2626]"
                />
              </div>

              <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-white dark:bg-[#0F2444] rounded-lg border border-[#CBD5E1] dark:border-[#2B4C8C]">
                {(
                  [
                    { key: 'all', label: 'الكل' },
                    { key: 'in-stock', label: 'متوفر' },
                    { key: 'out-of-stock', label: 'منتهية' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStockFilter(tab.key)}
                    className={`h-9 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      stockFilter === tab.key
                        ? tab.key === 'out-of-stock'
                          ? 'bg-[#DC2626] text-white shadow-xs'
                          : 'bg-[#1E3A8A] dark:bg-white text-white dark:text-[#0F2952] shadow-xs'
                        : 'text-[#475569] dark:text-[#CBD5E1] hover:text-[#1E3A8A] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {products.length > 0 && (
              <div>
                {confirmClearAll ? (
                  <div className="inline-flex items-center gap-2 bg-white dark:bg-[#0F2444] border border-[#FECACA] dark:border-[#DC2626]/50 rounded-lg px-3 py-1.5">
                    <span className="text-xs font-semibold text-[#DC2626] dark:text-[#FCA5A5]">
                      حذف كل المنتجات ({products.length})؟
                    </span>
                    <button
                      type="button"
                      disabled={clearingAll}
                      onClick={handleClearAllProducts}
                      className="h-8 px-3 text-xs font-semibold bg-[#DC2626] text-white rounded-md hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
                    >
                      {clearingAll ? 'جاري الحذف...' : 'نعم، احذف الكل'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      className="h-8 px-3 text-xs font-semibold border border-[#CBD5E1] dark:border-[#2B4C8C] bg-white dark:bg-[#132B52] text-[#0F172A] dark:text-white rounded-md hover:bg-[#F8FAFC] dark:hover:bg-[#1E3A8A] cursor-pointer"
                    >
                      تراجع
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    className="h-10 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-semibold bg-white dark:bg-[#0F2444] border border-[#FECACA] dark:border-[#DC2626]/50 text-[#DC2626] dark:text-[#FCA5A5] hover:bg-[#FEF2F2] dark:hover:bg-[#450A0A]/50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف جميع المنتجات</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl p-10 text-center space-y-3">
              <p className="text-base font-semibold text-[#0F172A] dark:text-white">
                لا توجد منتجات في هذا العرض
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setFormModalOpen(true);
                }}
                className="inline-flex items-center gap-2 h-11 px-5 bg-[#DC2626] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة منتج الآن</span>
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Inventory Cards */}
              <div className="grid grid-cols-1 gap-3 md:hidden">
                {filteredProducts.map((product) => {
                  const outOfStock = isProductOutOfStock(product);
                  const isBusy = busyId === product.id;
                  const isConfirmingDelete = confirmDeleteId === product.id;

                  return (
                    <div
                      key={product.id}
                      className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl p-4 space-y-4"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-16 h-14 rounded-lg overflow-hidden bg-[#E2E8F0] dark:bg-[#132B52] border border-[#CBD5E1] dark:border-[#1E3A8A] shrink-0">
                          <ProductImage
                            src={product.imageUrl}
                            alt={product.name}
                            outOfStock={outOfStock}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                            <span>{getCategoryName(categories, product.category)}</span>
                            <span className="font-mono tabular-nums">{product.sku}</span>
                          </div>
                          <h3 className="text-sm font-bold text-[#0F172A] dark:text-white mt-0.5 line-clamp-2">
                            {product.name}
                          </h3>
                          <div className="flex items-center justify-between mt-1.5">
                            <span className="text-sm font-bold font-mono tabular-nums text-[#1E3A8A] dark:text-[#93C5FD]">
                              {formatPrice(product.price)}
                            </span>
                            {outOfStock ? (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#DC2626] dark:text-[#FCA5A5]">
                                <AlertCircle className="w-3.5 h-3.5" />
                                <span>الكمية منتهية</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] dark:text-[#93C5FD]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>متوفر ({product.stock})</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E2E8F0] dark:border-[#1E3A8A]">
                        <div className="inline-flex items-center border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52]">
                          <button
                            type="button"
                            disabled={isBusy || product.stock <= 0}
                            onClick={() =>
                              handleQuickStockUpdate(product, {
                                stock: Math.max(0, product.stock - 1),
                              })
                            }
                            className="w-10 h-10 flex items-center justify-center text-[#0F172A] dark:text-white disabled:opacity-40"
                            aria-label="تقليل الكمية"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-10 text-center text-xs font-mono tabular-nums font-bold text-[#0F172A] dark:text-white">
                            {product.stock}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleQuickStockUpdate(product, {
                                stock: product.stock + 1,
                              })
                            }
                            className="w-10 h-10 flex items-center justify-center text-[#0F172A] dark:text-white disabled:opacity-40"
                            aria-label="زيادة الكمية"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleQuickStockUpdate(product, {
                              markedOutOfStock: !outOfStock,
                            })
                          }
                          className={`h-10 px-3.5 text-xs font-semibold rounded-lg border ${
                            outOfStock
                              ? 'border-[#1E3A8A]/30 dark:border-[#3B82F6]/40 text-[#1E3A8A] dark:text-[#93C5FD] bg-[#EFF6FF] dark:bg-[#132B52]'
                              : 'border-[#DC2626]/30 dark:border-[#DC2626]/40 text-[#DC2626] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#450A0A]/50'
                          }`}
                        >
                          {outOfStock ? 'إعادة التوفر' : 'تحديد منتهي الكمية'}
                        </button>
                      </div>

                      {isConfirmingDelete ? (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDeleteProduct(product.id)}
                            className="h-10 text-xs font-semibold bg-[#DC2626] text-white rounded-lg"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-10 text-xs font-semibold border border-[#CBD5E1] dark:border-[#2B4C8C] bg-white dark:bg-[#132B52] text-[#0F172A] dark:text-white rounded-lg"
                          >
                            تراجع
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(product);
                              setFormModalOpen(true);
                            }}
                            className="h-10 inline-flex items-center justify-center gap-1.5 text-xs font-semibold border border-[#CBD5E1] dark:border-[#2B4C8C] bg-[#F8FAFC] dark:bg-[#132B52] text-[#1E3A8A] dark:text-[#93C5FD] rounded-lg"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(product.id)}
                            className="h-10 inline-flex items-center justify-center gap-1.5 text-xs font-semibold border border-[#FECACA] dark:border-[#DC2626]/40 bg-[#FEF2F2] dark:bg-[#450A0A]/50 text-[#DC2626] dark:text-[#FCA5A5] rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Inventory Table */}
              <div className="hidden md:block bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="border-b border-[#CBD5E1] dark:border-[#1E3A8A] bg-[#F8FAFC] dark:bg-[#132B52] text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">
                        <th className="py-3.5 px-4">المنتج</th>
                        <th className="py-3.5 px-4">القسم</th>
                        <th className="py-3.5 px-4">السعر</th>
                        <th className="py-3.5 px-4">الكمية والحالة</th>
                        <th className="py-3.5 px-4">إجراءات سريعة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A8A] text-sm">
                      {filteredProducts.map((product) => {
                        const outOfStock = isProductOutOfStock(product);
                        const isBusy = busyId === product.id;
                        const isConfirmingDelete = confirmDeleteId === product.id;

                        return (
                          <tr
                            key={product.id}
                            className="hover:bg-[#F8FAFC] dark:hover:bg-[#132B52]/70 transition-colors"
                          >
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3 min-w-[220px]">
                                <div className="w-14 h-12 rounded-lg overflow-hidden bg-[#E2E8F0] dark:bg-[#132B52] border border-[#CBD5E1] dark:border-[#1E3A8A] shrink-0">
                                  <ProductImage
                                    src={product.imageUrl}
                                    alt={product.name}
                                    outOfStock={outOfStock}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#0F172A] dark:text-white line-clamp-1">
                                    {product.name}
                                  </p>
                                  <p className="text-xs font-mono text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                                    {product.sku}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-xs text-[#475569] dark:text-[#CBD5E1] whitespace-nowrap">
                              {getCategoryName(categories, product.category)}
                            </td>

                            <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-[#1E3A8A] dark:text-[#93C5FD] whitespace-nowrap">
                              {formatPrice(product.price)}
                            </td>

                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <div className="inline-flex items-center border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52]">
                                  <button
                                    type="button"
                                    disabled={isBusy || product.stock <= 0}
                                    onClick={() =>
                                      handleQuickStockUpdate(product, {
                                        stock: Math.max(0, product.stock - 1),
                                      })
                                    }
                                    className="p-1.5 text-[#0F172A] dark:text-white hover:bg-[#E2E8F0] dark:hover:bg-[#1E3A8A] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                                    aria-label="تقليل الكمية"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="w-9 text-center text-xs font-mono tabular-nums font-bold text-[#0F172A] dark:text-white">
                                    {product.stock}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleQuickStockUpdate(product, {
                                        stock: product.stock + 1,
                                      })
                                    }
                                    className="p-1.5 text-[#0F172A] dark:text-white hover:bg-[#E2E8F0] dark:hover:bg-[#1E3A8A] disabled:opacity-40 cursor-pointer"
                                    aria-label="زيادة الكمية"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                {outOfStock ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#DC2626] dark:text-[#FCA5A5]">
                                    <AlertCircle className="w-3.5 h-3.5" />
                                    <span>الكمية منتهية</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] dark:text-[#93C5FD]">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>متوفر</span>
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 whitespace-nowrap">
                              {isConfirmingDelete ? (
                                <div className="inline-flex items-center gap-2">
                                  <span className="text-xs text-[#DC2626] dark:text-[#FCA5A5] font-semibold">
                                    تأكيد الحذف؟
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleDeleteProduct(product.id)}
                                    className="px-2.5 py-1.5 text-xs font-semibold bg-[#DC2626] text-white rounded-md hover:bg-[#B91C1C] cursor-pointer"
                                  >
                                    نعم، احذف
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2.5 py-1.5 text-xs font-medium border border-[#CBD5E1] dark:border-[#2B4C8C] bg-white dark:bg-[#132B52] text-[#0F172A] dark:text-white rounded-md hover:bg-[#F8FAFC] dark:hover:bg-[#1E3A8A] cursor-pointer"
                                  >
                                    تراجع
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleQuickStockUpdate(product, {
                                        markedOutOfStock: !outOfStock,
                                      })
                                    }
                                    className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                                      outOfStock
                                        ? 'border-[#1E3A8A]/30 dark:border-[#3B82F6]/40 text-[#1E3A8A] dark:text-[#93C5FD] bg-[#EFF6FF] dark:bg-[#132B52] hover:bg-[#DBEAFE] dark:hover:bg-[#1E3A8A]'
                                        : 'border-[#DC2626]/30 dark:border-[#DC2626]/40 text-[#DC2626] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#450A0A]/50 hover:bg-[#FEE2E2] dark:hover:bg-[#7F1D1D]/50'
                                    }`}
                                  >
                                    {outOfStock ? 'إعادة التوفر' : 'تحديد منتهي الكمية'}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingProduct(product);
                                      setFormModalOpen(true);
                                    }}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-[#CBD5E1] dark:border-[#2B4C8C] bg-white dark:bg-[#132B52] text-[#1E3A8A] dark:text-[#93C5FD] rounded-md hover:bg-[#F8FAFC] dark:hover:bg-[#1E3A8A] cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    <span>تعديل</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(product.id)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-[#FECACA] dark:border-[#DC2626]/40 bg-white dark:bg-[#450A0A]/40 text-[#DC2626] dark:text-[#FCA5A5] rounded-md hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/50 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>حذف</span>
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      ) : activeTab === 'categories' ? (
        <div className="space-y-6">
          {/* Add Category Card */}
          <form
            onSubmit={handleAddCategory}
            className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl p-5 flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
          >
            <div className="flex-1">
              <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                إضافة تصنيف جديد للمتجر
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="مثال: كابلات وأسلاك كهربائية، لوحات توزيع، شرائط ليد..."
                className="w-full h-11 px-3.5 text-sm text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52] focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#93C5FD]"
              />
            </div>
            <button
              type="submit"
              disabled={categoryBusy}
              className="h-11 px-6 bg-[#1E3A8A] text-white text-sm font-semibold rounded-lg hover:bg-[#DC2626] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              <span>{categoryBusy ? 'جاري الإضافة...' : 'إضافة التصنيف'}</span>
            </button>
          </form>

          {/* Categories List */}
          {categories.length === 0 ? (
            <div className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl p-10 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
              لا توجد تصنيفات مضافة حالياً. أضف تصنيفك الأول من النموذج أعلاه.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {categories.map((cat) => {
                const count = products.filter((p) => p.category === cat.id).length;
                const isConfirming = confirmDeleteCategoryId === cat.id;

                return (
                  <div
                    key={cat.id}
                    className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <h3 className="text-base font-bold text-[#0F172A] dark:text-white">{cat.name}</h3>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 tabular-nums">
                        عدد المنتجات المرتبطة: {count}
                      </p>
                    </div>

                    {isConfirming ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={categoryBusy}
                          onClick={() => handleDeleteCategory(cat.id)}
                          className="h-10 text-xs font-semibold bg-[#DC2626] text-white rounded-lg cursor-pointer"
                        >
                          تأكيد الحذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCategoryId(null)}
                          className="h-10 text-xs font-semibold border border-[#CBD5E1] dark:border-[#2B4C8C] bg-white dark:bg-[#132B52] text-[#0F172A] dark:text-white rounded-lg cursor-pointer"
                        >
                          تراجع
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCategoryId(cat.id)}
                        className="h-10 w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold border border-[#FECACA] dark:border-[#DC2626]/40 bg-[#FEF2F2] dark:bg-[#450A0A]/50 text-[#DC2626] dark:text-[#FCA5A5] hover:bg-[#FEE2E2] dark:hover:bg-[#7F1D1D]/50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف التصنيف</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {ordersLoading ? (
            <div className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl p-8 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
              جاري تحميل الطلبات...
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl p-12 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
              لا توجد طلبات مسجلة حتى الآن. عند إتمام أي عميل لطلب من السلة سيظهر هنا تلقائياً.
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                      <span className="font-mono font-bold text-[#1E3A8A] dark:text-[#93C5FD]">
                        {order.orderNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#0F172A] dark:text-white font-semibold">{order.customerName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{order.phone}</span>
                    </div>
                    <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">
                      {order.city} — {order.address}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      {order.items.map((i) => `${i.name} (×${i.quantity})`).join(' · ')}
                    </p>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
                    <span className="text-base font-bold font-mono tabular-nums text-[#DC2626] dark:text-[#FCA5A5]">
                      {formatPrice(order.total)}
                    </span>
                    <select
                      value={order.status}
                      onChange={(e) =>
                        handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                      }
                      className="h-10 px-3 text-xs font-semibold text-[#0F172A] dark:text-white border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52]"
                    >
                      {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {formModalOpen && (
        <ProductFormModal
          key={editingProduct?.id ?? 'new-product'}
          open={formModalOpen}
          editingProduct={editingProduct}
          categories={categories}
          onClose={() => {
            setFormModalOpen(false);
            setEditingProduct(null);
          }}
          onSaved={(savedProduct, isEdit) => {
            setActionMessage(
              isEdit
                ? `تم تحديث "${savedProduct.name}" في قاعدة بيانات Firebase وظهوره فوراً بالمتجر.`
                : `تم حفظ "${savedProduct.name}" في قاعدة بيانات Firebase وظهوره فوراً لجميع الزوار.`
            );
            setFormModalOpen(false);
            setEditingProduct(null);
          }}
        />
      )}
    </main>
  );
}
