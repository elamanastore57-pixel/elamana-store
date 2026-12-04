import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Upload, X } from 'lucide-react';
import {
  createProductDoc,
  isSafeImageUrl,
  updateProductDoc,
} from '../services/firestoreStore';
import type {
  CategoryItem,
  Product,
  ProductCategory,
  ProductPayload,
} from '../types';
import { PRESET_IMAGES } from '../utils/format';
import { ProductImage } from './ProductImage';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: Product | null;
  categories: CategoryItem[];
  onClose: () => void;
  onSaved: (product: Product, isEdit: boolean) => void;
}

export function ProductFormModal({
  open,
  editingProduct,
  categories,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const [name, setName] = useState(editingProduct?.name ?? '');
  const [sku, setSku] = useState(editingProduct?.sku ?? '');
  const [category, setCategory] = useState<ProductCategory>(
    editingProduct?.category && categories.some((c) => c.id === editingProduct.category)
      ? editingProduct.category
      : categories[0]?.id ?? 'general'
  );
  const [price, setPrice] = useState(
    editingProduct ? String(editingProduct.price) : ''
  );
  const [stock, setStock] = useState(
    editingProduct ? String(editingProduct.stock) : '10'
  );
  const [markedOutOfStock, setMarkedOutOfStock] = useState(
    editingProduct ? editingProduct.markedOutOfStock || editingProduct.stock === 0 : false
  );
  const [specs, setSpecs] = useState(editingProduct?.specs ?? '');
  const [warranty, setWarranty] = useState(editingProduct?.warranty ?? 'ضمان سنتين');
  const [description, setDescription] = useState(editingProduct?.description ?? '');
  const [imageUrl, setImageUrl] = useState(
    editingProduct?.imageUrl ?? PRESET_IMAGES[0].url
  );
  const [featured, setFeatured] = useState(editingProduct?.featured ?? true);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!open) return null;

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMsg('يرجى اختيار صورة بصيغة JPG أو PNG أو WEBP.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setErrorMsg('حجم الصورة يجب ألا يتجاوز ٣ ميجابايت.');
      return;
    }

    setErrorMsg('');
    setUploading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('read failed'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mimeType: file.type,
          dataBase64: base64,
        }),
      });
      if (!res.ok) {
        setErrorMsg(
          'على استضافة Netlify السحابية، يرجى لصق رابط صورة مباشر (https://...) أو اختيار صورة من المعرض الجاهز بالأسفل.'
        );
        return;
      }
      const data = await res.json();
      if (data.url) {
        setImageUrl(data.url);
      }
    } catch {
      setErrorMsg(
        'على استضافة Netlify السحابية، يرجى لصق رابط صورة مباشر (https://...) أو اختيار صورة من المعرض الجاهز بالأسفل.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const parsedPrice = Number(price);
    const parsedStock = markedOutOfStock ? 0 : Math.max(0, Math.floor(Number(stock) || 0));
    const trimmedName = name.trim();
    const trimmedImageUrl = imageUrl.trim();

    if (trimmedName.length < 2 || trimmedName.length > 140) {
      setErrorMsg('اسم المنتج يجب أن يكون بين حرفين و١٤٠ حرفاً.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice > 1_000_000) {
      setErrorMsg('يرجى إدخال سعر صحيح أكبر من صفر.');
      return;
    }
    if (trimmedImageUrl && !isSafeImageUrl(trimmedImageUrl)) {
      setErrorMsg('رابط الصورة يجب أن يبدأ بـ https:// أو يكون من صور المعرض.');
      return;
    }

    const payload: ProductPayload = {
      name: trimmedName,
      sku: sku.trim().slice(0, 50),
      category,
      price: parsedPrice,
      stock: parsedStock,
      markedOutOfStock: markedOutOfStock || parsedStock === 0,
      specs: specs.trim().slice(0, 160),
      warranty: warranty.trim().slice(0, 80) || 'ضمان سنة',
      description: description.trim().slice(0, 1000),
      imageUrl: trimmedImageUrl || PRESET_IMAGES[0].url,
      featured,
    };

    setSaving(true);
    try {
      const isEdit = Boolean(editingProduct);
      const saved = isEdit
        ? await updateProductDoc(
            editingProduct!.id,
            payload,
            categories,
            editingProduct!.createdAt
          )
        : await createProductDoc(payload, categories);
      onSaved(saved, isEdit);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'تعذر حفظ المنتج في قاعدة البيانات. تأكد من صلاحية حساب المدير.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/65 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-form-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-white dark:bg-[#0F2444] rounded-2xl border border-[#CBD5E1] dark:border-[#1E3A8A] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#CBD5E1] dark:border-[#1E3A8A] flex items-center justify-between">
          <h2 id="product-form-title" className="text-lg font-bold text-[#1E3A8A] dark:text-white">
            {editingProduct ? 'تعديل بيانات المنتج' : 'إضافة منتج جديد للمتجر'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white rounded-lg cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-[#FEF2F2] dark:bg-[#450A0A]/60 border border-[#FECACA] dark:border-[#DC2626]/50 text-xs font-semibold text-[#DC2626] dark:text-[#FCA5A5]">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                اسم المنتج *
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: كشاف ليد موجه 30 وات"
                className="w-full h-11 px-3.5 text-sm text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52] focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#93C5FD]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                التصنيف *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full h-11 px-3.5 text-sm text-[#0F172A] dark:text-white border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52] focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#93C5FD]"
              >
                {categories.length === 0 ? (
                  <option value="general">عام</option>
                ) : (
                  categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                كود المنتج (SKU)
              </label>
              <input
                type="text"
                maxLength={50}
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="يُنشأ تلقائياً إذا تُرك فارغاً"
                className="w-full h-11 px-3.5 text-sm font-mono text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52] focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#93C5FD]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                السعر (ج.م) *
              </label>
              <input
                type="number"
                required
                min="1"
                max="1000000"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="1250"
                className="w-full h-11 px-3.5 text-sm font-mono tabular-nums text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52] focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#93C5FD]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                الكمية المتوفرة بالمخزون *
              </label>
              <input
                type="number"
                required
                min="0"
                max="100000"
                step="1"
                disabled={markedOutOfStock}
                value={markedOutOfStock ? '0' : stock}
                onChange={(e) => {
                  const val = e.target.value;
                  setStock(val);
                  if (Number(val) === 0) setMarkedOutOfStock(true);
                }}
                className="w-full h-11 px-3.5 text-sm font-mono tabular-nums text-[#0F172A] dark:text-white border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52] disabled:opacity-50 focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#93C5FD]"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 p-3.5 rounded-lg border border-[#CBD5E1] dark:border-[#2B4C8C] bg-[#F8FAFC] dark:bg-[#132B52] cursor-pointer">
            <input
              type="checkbox"
              checked={markedOutOfStock}
              onChange={(e) => {
                const checked = e.target.checked;
                setMarkedOutOfStock(checked);
                if (!checked && Number(stock) === 0) {
                  setStock('5');
                }
              }}
              className="w-4 h-4 accent-[#DC2626]"
            />
            <div>
              <span className="text-sm font-semibold text-[#0F172A] dark:text-white block">
                تحديد المنتج كـ «الكمية منتهية»
              </span>
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                عند التفعيل سيظهر المنتج للعملاء بعبارة «الكمية منتهية» ولن يمكن إضافته للسلة.
              </span>
            </div>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                المواصفات الفنية (القدرة / الجهد / اللون)
              </label>
              <input
                type="text"
                maxLength={160}
                value={specs}
                onChange={(e) => setSpecs(e.target.value)}
                placeholder="مثال: 24W · 3000K · IP65"
                className="w-full h-11 px-3.5 text-sm text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52] focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#93C5FD]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                الضمان
              </label>
              <input
                type="text"
                maxLength={80}
                value={warranty}
                onChange={(e) => setWarranty(e.target.value)}
                placeholder="ضمان سنتين"
                className="w-full h-11 px-3.5 text-sm text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52] focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#93C5FD]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1.5">
              وصف المنتج
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="اكتب تفاصيل الخامات والاستخدامات..."
              className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52] focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#93C5FD]"
            />
          </div>

          <div className="space-y-3 pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A8A]">
            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              صورة المنتج (رابط مباشر https:// أو من المعرض الجاهز)
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
              <div className="sm:col-span-4 aspect-[4/3] rounded-lg overflow-hidden border border-[#CBD5E1] dark:border-[#2B4C8C] bg-[#E2E8F0] dark:bg-[#132B52]">
                <ProductImage
                  src={imageUrl}
                  alt={name || 'معاينة المنتج'}
                  outOfStock={markedOutOfStock}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="sm:col-span-8 space-y-3">
                <input
                  type="text"
                  maxLength={600}
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="الصق رابط صورة مباشر https://..."
                  className="w-full h-10 px-3 text-xs font-mono text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52] focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#93C5FD]"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-[#CBD5E1] dark:border-[#2B4C8C] bg-[#F8FAFC] dark:bg-[#132B52] hover:bg-[#E2E8F0] dark:hover:bg-[#1E3A8A] text-[11px] font-semibold text-[#1E3A8A] dark:text-[#93C5FD] cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#DC2626] dark:text-[#FCA5A5]" />
                    <span>{uploading ? 'جاري الرفع...' : 'رفع من الجهاز (خادم محلي)'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileUpload}
                      disabled={uploading}
                      className="hidden"
                    />
                  </label>
                </div>

                <div>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mb-1.5">
                    أو اختر من صور الاستوديو الجاهزة:
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {PRESET_IMAGES.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setImageUrl(preset.url)}
                        title={preset.label}
                        className={`aspect-square rounded-md overflow-hidden border-2 cursor-pointer ${
                          imageUrl === preset.url
                            ? 'border-[#DC2626]'
                            : 'border-transparent opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="w-4 h-4 accent-[#1E3A8A]"
            />
            <span>تمييز المنتج في أعلى الكتالوج</span>
          </label>

          <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#1E3A8A] grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 text-sm font-semibold border border-[#CBD5E1] dark:border-[#2B4C8C] bg-white dark:bg-[#132B52] text-[#0F172A] dark:text-white rounded-lg hover:bg-[#F8FAFC] dark:hover:bg-[#1E3A8A] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="h-11 px-6 text-sm font-semibold bg-[#1E3A8A] text-white rounded-lg hover:bg-[#DC2626] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving
                ? 'جاري الحفظ...'
                : editingProduct
                ? 'حفظ التعديلات'
                : 'إضافة المنتج للمتجر'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
