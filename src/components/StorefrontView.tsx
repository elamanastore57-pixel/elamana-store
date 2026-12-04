import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Headphones,
  Lock,
  MessageCircle,
  MessageSquareWarning,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import type {
  CategoryItem,
  Product,
  ProductCategory,
} from '../types';
import {
  STORE_CONTACTS,
  formatPrice,
  getCategoryName,
  isProductOutOfStock,
} from '../utils/format';
import { ProductImage } from './ProductImage';

interface StorefrontViewProps {
  products: Product[];
  categories: CategoryItem[];
  loading: boolean;
  activeCategory: ProductCategory | 'all';
  onCategoryChange: (category: ProductCategory | 'all') => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onOpenAdmin: () => void;
}

type AvailabilityFilter = 'all' | 'in-stock' | 'out-of-stock';

export function StorefrontView({
  products,
  categories,
  loading,
  activeCategory,
  onCategoryChange,
  onSelectProduct,
  onAddToCart,
  onOpenAdmin,
}: StorefrontViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [availability, setAvailability] = useState<AvailabilityFilter>('all');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (activeCategory !== 'all' && p.category !== activeCategory) return false;
      const out = isProductOutOfStock(p);
      if (availability === 'in-stock' && out) return false;
      if (availability === 'out-of-stock' && !out) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.specs.toLowerCase().includes(q) ||
        getCategoryName(categories, p.category).toLowerCase().includes(q)
      );
    });
  }, [products, categories, activeCategory, availability, searchQuery]);

  const filterTabs: { key: ProductCategory | 'all'; label: string }[] = [
    { key: 'all', label: 'جميع الأقسام' },
    ...categories.map((cat) => ({ key: cat.id, label: cat.name })),
  ];

  const { sales, customerService, complaints } = STORE_CONTACTS;

  return (
    <main>
      {/* Section 1: Storefront Hero */}
      <section className="max-w-[1280px] mx-auto px-3 sm:px-8 pt-6 sm:pt-8 pb-10 sm:pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-8 items-stretch bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-2xl overflow-hidden transition-colors">
          <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-6 sm:gap-8">
            <div className="space-y-4 sm:space-y-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">
                <span className="text-[#1E3A8A] dark:text-[#60A5FA]">الإضاءة المعمارية</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#DC2626] dark:text-[#F87171]">الأدوات الكهربائية الاحترافية</span>
              </div>

              <h1
                className="text-2xl sm:text-4xl lg:text-[42px] font-bold text-[#0F172A] dark:text-white leading-[1.25] max-w-xl"
                style={{ textWrap: 'balance' }}
              >
                تجهيزات كهربائية دقيقة وإضاءة حديثة تصنع فارق المساحة
              </h1>

              <p className="text-sm sm:text-base text-[#475569] dark:text-[#CBD5E1] leading-relaxed max-w-lg">
                مجموعة منتقاة من وحدات الإضاءة الموفرة، المفاتيح الذكية، ومعدات الفحص
                والتركيب المعتمدة للمنازل العصرية والمشاريع الهندسية.
              </p>
            </div>

            <div className="space-y-5">
              {/* Mobile-clean CTA stack / Desktop row (Sales Line) */}
              <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3">
                <a
                  href="#catalog"
                  className="inline-flex items-center justify-center h-11 px-6 bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] transition-colors duration-150 whitespace-nowrap shrink-0"
                >
                  تصفح الكتالوج
                </a>
                <div className="grid grid-cols-2 sm:flex gap-2.5 sm:gap-3">
                  <a
                    href={sales.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 h-11 px-4 bg-[#F8FAFC] dark:bg-[#132B52] text-[#0F172A] dark:text-white border border-[#CBD5E1] dark:border-[#2B4C8C] text-xs sm:text-sm font-semibold rounded-lg hover:bg-[#E2E8F0] dark:hover:bg-[#1E3A8A] transition-colors duration-150 whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-4 h-4 text-[#15803D] dark:text-[#4ADE80] shrink-0" />
                    <span>واتساب المبيعات</span>
                  </a>
                  <a
                    href={`tel:${sales.phone}`}
                    className="inline-flex items-center justify-center gap-1.5 h-11 px-4 bg-[#FEF2F2] dark:bg-[#7F1D1D]/30 text-[#DC2626] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#DC2626]/40 text-xs sm:text-sm font-semibold rounded-lg hover:bg-[#FEE2E2] dark:hover:bg-[#7F1D1D]/50 transition-colors duration-150 whitespace-nowrap shrink-0"
                  >
                    <Phone className="w-4 h-4 shrink-0" />
                    <span className="font-mono tabular-nums">{sales.phone}</span>
                  </a>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#1E3A8A] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#475569] dark:text-[#CBD5E1]">
                <span>ضمان فعلي حتى ٣ سنوات</span>
                <span aria-hidden="true">·</span>
                <span>مصاريف الشحن ثابتة ٦٠ ج.م</span>
                <span aria-hidden="true">·</span>
                <span>مبيعات مباشرة: {sales.phone}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[220px] sm:min-h-[340px] bg-[#E2E8F0] dark:bg-[#0B1E3D]">
            <ProductImage
              src="/src/assets/images/hero_lighting_showroom_1796402374811.jpg"
              alt="صالة عرض الإضاءة المعمارية الحديثة"
              className="w-full h-full lg:absolute lg:inset-0 object-cover"
            />
          </div>
        </div>
      </section>

      {/* Section 2: Catalog Toolbar & Product Collection Grid */}
      <section id="catalog" className="max-w-[1280px] mx-auto px-3 sm:px-8 py-6 sm:py-8">
        <div className="flex flex-col gap-5 mb-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2952] dark:text-white">
                الكتالوج المتاح
              </h2>
              <p className="text-sm text-[#475569] dark:text-[#BFDBFE] mt-1 tabular-nums">
                عرض {filteredProducts.length} من أصل {products.length} منتج
              </p>
            </div>

            {/* Search & Availability controls */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث بالاسم، الكود، أو المواصفات..."
                  className="w-full sm:w-72 h-11 pr-10 pl-3.5 text-sm text-[#0F172A] dark:text-white bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg focus:outline-none focus:border-[#DC2626]"
                />
              </div>

              <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-white dark:bg-[#132B52] rounded-lg border border-[#CBD5E1] dark:border-[#2B4C8C]">
                {(
                  [
                    { key: 'all', label: 'الكل' },
                    { key: 'in-stock', label: 'متوفر' },
                    { key: 'out-of-stock', label: 'منتهي' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setAvailability(item.key)}
                    className={`h-9 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      availability === item.key
                        ? item.key === 'out-of-stock'
                          ? 'bg-[#DC2626] text-white shadow-xs'
                          : 'bg-[#1E3A8A] dark:bg-white text-white dark:text-[#0F2952] shadow-xs'
                        : 'text-[#475569] dark:text-[#DBEAFE] hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Category filter buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {filterTabs.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => onCategoryChange(cat.key)}
                className={`h-10 px-4 text-xs sm:text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategory === cat.key
                    ? 'bg-[#DC2626] text-white border-[#DC2626]'
                    : 'bg-white dark:bg-[#0F2444] text-[#0F172A] dark:text-[#E2E8F0] border-[#CBD5E1] dark:border-[#2B4C8C] hover:bg-[#EFF6FF] dark:hover:bg-[#1E3A8A] hover:text-[#1E3A8A] dark:hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#E2E8F0] dark:bg-[#132B52]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 bg-[#E2E8F0] dark:bg-[#132B52] rounded" />
                  <div className="h-5 w-3/4 bg-[#E2E8F0] dark:bg-[#132B52] rounded" />
                  <div className="h-4 w-1/2 bg-[#E2E8F0] dark:bg-[#132B52] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-2xl p-8 sm:p-12 text-center">
            <p className="text-lg font-semibold text-[#0F172A] dark:text-white mb-2">
              لا توجد منتجات مطابقة لبحثك
            </p>
            <p className="text-sm text-[#475569] dark:text-[#CBD5E1] mb-6">
              جرّب تغيير التصنيف أو البحث، أو تواصل مع قسم المبيعات عبر الهاتف والواتساب.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onCategoryChange('all');
                  setAvailability('all');
                  setSearchQuery('');
                }}
                className="w-full sm:w-auto h-11 px-5 text-sm font-semibold border border-[#CBD5E1] dark:border-[#2B4C8C] text-[#0F172A] dark:text-white rounded-lg hover:bg-[#F8FAFC] dark:hover:bg-[#132B52] cursor-pointer"
              >
                عرض كل المنتجات
              </button>
              <a
                href={sales.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center h-11 px-5 text-sm font-semibold bg-[#1E3A8A] dark:bg-[#DC2626] text-white rounded-lg hover:bg-[#1D4ED8] dark:hover:bg-[#B91C1C]"
              >
                تواصل مع المبيعات (واتساب)
              </a>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => {
              const outOfStock = isProductOutOfStock(product);
              return (
                <article
                  key={product.id}
                  className="group bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl overflow-hidden flex flex-col transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-md"
                >
                  {/* 4:3 Image Backdrop */}
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="relative aspect-[4/3] w-full bg-[#E2E8F0] dark:bg-[#132B52] overflow-hidden text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1E3A8A]"
                  >
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      outOfStock={outOfStock}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </button>

                  {/* Clean Card Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="text-[#1E3A8A] dark:text-[#60A5FA] font-medium">
                            {getCategoryName(categories, product.category)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{product.sku}</span>
                        </div>
                        {outOfStock ? (
                          <span className="inline-flex items-center gap-1 font-bold text-[#DC2626] dark:text-[#F87171] whitespace-nowrap shrink-0">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>الكمية منتهية</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#1E3A8A] dark:text-[#93C5FD] whitespace-nowrap shrink-0 tabular-nums">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>متوفر ({product.stock})</span>
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="text-right w-full cursor-pointer"
                      >
                        <h3 className="text-base font-bold text-[#0F172A] dark:text-white leading-snug group-hover:text-[#1E3A8A] dark:group-hover:text-[#93C5FD] transition-colors line-clamp-2">
                          {product.name}
                        </h3>
                      </button>

                      <p className="text-xs text-[#475569] dark:text-[#CBD5E1] line-clamp-1">
                        {product.specs || product.warranty}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E3A8A] flex items-center justify-between gap-3">
                      <span className="text-lg font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
                        {formatPrice(product.price)}
                      </span>

                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => onAddToCart(product)}
                        className={`h-10 px-4 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                          outOfStock
                            ? 'bg-[#E2E8F0] dark:bg-[#132B52] text-[#64748B] dark:text-[#94A3B8] cursor-not-allowed'
                            : 'bg-[#DC2626] text-white hover:bg-[#B91C1C] cursor-pointer'
                        }`}
                      >
                        {outOfStock ? 'الكمية منتهية' : 'أضف للسلة'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Craftsmanship & Technical Standards */}
      <section className="max-w-[1280px] mx-auto px-3 sm:px-8 pt-10 pb-6">
        <div className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-2xl p-6 sm:p-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2">
            <Sparkles className="w-5 h-5 text-[#DC2626] dark:text-[#F87171]" strokeWidth={1.75} />
            <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
              إضاءة عالية النقاء CRI 95+
            </h3>
            <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
              وحدات LED معمارية خالية من الوميض بدرجات حرارة لونية دقيقة تحافظ على
              ألوان الأثاث والديكور الطبيعي.
            </p>
          </div>

          <div className="space-y-2">
            <Zap className="w-5 h-5 text-[#1E3A8A] dark:text-[#60A5FA]" strokeWidth={1.75} />
            <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
              معدات كهربائية بمعايير أمان VDE
            </h3>
            <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
              أدوات فحص وربط معزولة ومختبرة للجهد العالي مع محركات بدون فحمات لعمر
              تشغيلي أطول في مواقع العمل.
            </p>
          </div>

          <div className="space-y-2">
            <ShieldCheck className="w-5 h-5 text-[#DC2626] dark:text-[#F87171]" strokeWidth={1.75} />
            <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
              ضمان وتوصيل لجميع المحافظات
            </h3>
            <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
              ضمان معتمد حتى ٣ سنوات مع شحن ثابت ٦٠ ج.م والدفع عند الاستلام وفريق دعم مخصص لخدمتك.
            </p>
          </div>
        </div>
      </section>

      {/* Section 4: Dedicated Support & Department Contacts */}
      <section className="max-w-[1280px] mx-auto px-3 sm:px-8 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* 1. Sales */}
          <div className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1E3A8A] dark:text-[#93C5FD]">
              <Phone className="w-4 h-4 text-[#DC2626] dark:text-[#F87171]" />
              <span>{sales.label}</span>
            </div>
            <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
              لاستقبال الطلبات، عروض الأسعار، وتأكيد الشحن الفوري.
            </p>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A8A]">
              <a
                href={`tel:${sales.phone}`}
                className="font-mono tabular-nums text-base font-bold text-[#0F172A] dark:text-white hover:text-[#DC2626]"
              >
                {sales.phone}
              </a>
              <a
                href={sales.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-[#166534]"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>واتساب</span>
              </a>
            </div>
          </div>

          {/* 2. Customer Service */}
          <div className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1E3A8A] dark:text-[#93C5FD]">
              <Headphones className="w-4 h-4 text-[#1E3A8A] dark:text-[#60A5FA]" />
              <span>{customerService.label}</span>
            </div>
            <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
              لمتابعة حالة الطلبات، مواعيد التسليم، وخدمات ما بعد البيع.
            </p>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A8A]">
              <a
                href={`tel:${customerService.phone}`}
                className="font-mono tabular-nums text-base font-bold text-[#0F172A] dark:text-white hover:text-[#DC2626]"
              >
                {customerService.phone}
              </a>
              <a
                href={customerService.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8]"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>واتساب</span>
              </a>
            </div>
          </div>

          {/* 3. Complaints & Inquiries */}
          <div className="bg-white dark:bg-[#0F2444] border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1E3A8A] dark:text-[#93C5FD]">
              <MessageSquareWarning className="w-4 h-4 text-[#DC2626] dark:text-[#F87171]" />
              <span>{complaints.label}</span>
            </div>
            <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
              لاستقبال الملاحظات، الاستفسارات الفنية، والشكاوى على مدار اليوم.
            </p>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A8A]">
              <a
                href={`tel:${complaints.phone}`}
                className="font-mono tabular-nums text-base font-bold text-[#0F172A] dark:text-white hover:text-[#DC2626]"
              >
                {complaints.phone}
              </a>
              <a
                href={complaints.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#CBD5E1] dark:border-[#2B4C8C] bg-[#F8FAFC] dark:bg-[#132B52] text-[#0F172A] dark:text-white text-xs font-semibold hover:bg-[#E2E8F0] dark:hover:bg-[#1E3A8A]"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#15803D] dark:text-[#4ADE80]" />
                <span>واتساب</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Footer with All 3 Department Contacts & Discreet Bottom-Left Admin Trigger */}
      <footer className="border-t border-[#CBD5E1] dark:border-[#1E3A8A] bg-white dark:bg-[#0B1E3D] mt-4 pb-16 sm:pb-8 transition-colors">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-8 py-7 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[#475569] dark:text-[#CBD5E1]">
          <p className="font-bold text-[#1E3A8A] dark:text-white text-center md:text-right">
            الأمانة للأدوات الكهربائية والإضاءة الحديثة
          </p>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <a
              href={`tel:${sales.phone}`}
              className="inline-flex items-center gap-1.5 text-[#0F172A] dark:text-white hover:text-[#DC2626] font-semibold"
            >
              <Phone className="w-3.5 h-3.5 text-[#DC2626] dark:text-[#F87171]" />
              <span>المبيعات:</span>
              <span className="font-mono tabular-nums">{sales.phone}</span>
            </a>

            <a
              href={`tel:${customerService.phone}`}
              className="inline-flex items-center gap-1.5 text-[#0F172A] dark:text-white hover:text-[#DC2626] font-semibold"
            >
              <Headphones className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#60A5FA]" />
              <span>خدمة العملاء:</span>
              <span className="font-mono tabular-nums">{customerService.phone}</span>
            </a>

            <a
              href={`tel:${complaints.phone}`}
              className="inline-flex items-center gap-1.5 text-[#0F172A] dark:text-white hover:text-[#DC2626] font-semibold"
            >
              <MessageSquareWarning className="w-3.5 h-3.5 text-[#DC2626] dark:text-[#F87171]" />
              <span>الشكاوى والاستفسارات:</span>
              <span className="font-mono tabular-nums">{complaints.phone}</span>
            </a>

            <button
              type="button"
              onClick={onOpenAdmin}
              aria-label="إدارة المتجر"
              className="p-2 rounded-md text-[#94A3B8] opacity-25 hover:opacity-75 transition-opacity cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </footer>
    </main>
  );
}
