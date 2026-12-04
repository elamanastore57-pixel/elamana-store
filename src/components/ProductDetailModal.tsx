import { useState } from 'react';
import { Minus, Plus, ShieldCheck, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { CategoryItem, Product } from '../types';
import {
  STORE_CONTACTS,
  formatPrice,
  getCategoryName,
  isProductOutOfStock,
} from '../utils/format';
import { ProductImage } from './ProductImage';

interface ProductDetailModalProps {
  product: Product | null;
  categories: CategoryItem[];
  inCartQty: number;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

export function ProductDetailModal({
  product,
  categories,
  inCartQty,
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  const [qty, setQty] = useState(1);

  if (!product) return null;

  const outOfStock = isProductOutOfStock(product);
  const maxAddable = Math.max(0, product.stock - inCartQty);
  const { phone, whatsappUrl } = STORE_CONTACTS.sales;

  const handleConfirm = () => {
    if (outOfStock || maxAddable <= 0) return;
    const finalQty = Math.min(qty, maxAddable);
    onAddToCart(product, finalQty);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#0F2444] rounded-xl border border-[#CBD5E1] dark:border-[#1E3A8A] shadow-xl grid grid-cols-1 md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky visual gallery */}
        <div className="relative bg-[#E2E8F0] dark:bg-[#132B52] aspect-[4/3] md:aspect-auto md:min-h-[420px]">
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            outOfStock={outOfStock}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Contiguous purchase module */}
        <div className="p-5 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-start justify-between gap-4 mb-3">
              <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                <span className="text-[#1E3A8A] dark:text-[#60A5FA] font-semibold">
                  {getCategoryName(categories, product.category)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{product.sku}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 -m-2 text-[#64748B] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white rounded-lg cursor-pointer"
                aria-label="إغلاق التفاصيل"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2
              id="pdp-title"
              className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white leading-snug mb-3"
            >
              {product.name}
            </h2>

            <div className="flex flex-wrap items-baseline gap-4 mb-5">
              <span className="text-2xl font-bold font-mono tabular-nums text-[#1E3A8A] dark:text-[#93C5FD]">
                {formatPrice(product.price)}
              </span>

              {outOfStock ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#DC2626] dark:text-[#F87171]">
                  <AlertCircle className="w-4 h-4" />
                  <span>الكمية منتهية</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E3A8A] dark:text-[#93C5FD]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="tabular-nums">متوفر ({product.stock} قطعة)</span>
                </span>
              )}
            </div>

            {product.specs && (
              <div className="py-3 border-y border-[#E2E8F0] dark:border-[#1E3A8A] text-sm text-[#334155] dark:text-[#E2E8F0] mb-4">
                <span className="text-[#64748B] dark:text-[#94A3B8] ml-2">المواصفات الفنية:</span>
                <span className="font-medium">{product.specs}</span>
              </div>
            )}

            <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed mb-4">
              {product.description || 'منتج معتمد للاستخدام السكني والتجاري بجودة تصنيع عالية.'}
            </p>

            <div className="flex items-center gap-2 text-xs text-[#475569] dark:text-[#CBD5E1]">
              <ShieldCheck className="w-4 h-4 text-[#DC2626] dark:text-[#F87171]" />
              <span>{product.warranty}</span>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#1E3A8A] flex flex-col gap-3">
            {!outOfStock && maxAddable > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#334155] dark:text-[#E2E8F0]">
                  الكمية المطلوبة
                </span>
                <div className="inline-flex items-center border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52]">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 flex items-center justify-center text-[#0F172A] dark:text-white hover:bg-[#E2E8F0] dark:hover:bg-[#1E3A8A] rounded-r-lg cursor-pointer"
                    aria-label="تقليل الكمية"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-mono tabular-nums font-bold dark:text-white">
                    {Math.min(qty, maxAddable)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(maxAddable, q + 1))}
                    className="w-10 h-10 flex items-center justify-center text-[#0F172A] dark:text-white hover:bg-[#E2E8F0] dark:hover:bg-[#1E3A8A] rounded-l-lg cursor-pointer"
                    aria-label="زيادة الكمية"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={outOfStock || maxAddable <= 0}
              onClick={handleConfirm}
              className={`w-full h-11 px-6 rounded-lg text-sm font-semibold transition-colors duration-150 ${
                outOfStock
                  ? 'bg-[#E2E8F0] dark:bg-[#132B52] text-[#64748B] dark:text-[#94A3B8] cursor-not-allowed'
                  : maxAddable <= 0
                  ? 'bg-[#E2E8F0] dark:bg-[#132B52] text-[#64748B] dark:text-[#94A3B8] cursor-not-allowed'
                  : 'bg-[#DC2626] text-white hover:bg-[#B91C1C] cursor-pointer'
              }`}
            >
              {outOfStock
                ? 'الكمية منتهية — غير متاح للطلب حالياً'
                : maxAddable <= 0
                ? 'وصلت للحد الأقصى المتاح في السلة'
                : 'أضف إلى سلة التسوق'}
            </button>

            <a
              href={`${whatsappUrl}?text=${encodeURIComponent(
                `السلام عليكم، أستفسر عن: ${product.name} (${product.sku})`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-11 px-4 rounded-lg border border-[#CBD5E1] dark:border-[#2B4C8C] bg-[#F8FAFC] dark:bg-[#132B52] hover:bg-[#E2E8F0] dark:hover:bg-[#1E3A8A] text-xs font-semibold text-[#1E3A8A] dark:text-white flex items-center justify-center transition-colors"
            >
              استفسار مبيعات عبر واتساب ({phone})
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
