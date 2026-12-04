import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { createOrderDoc } from '../services/firestoreStore';
import type { CartItem, Order, Product } from '../types';
import {
  STORE_CONTACTS,
  formatPrice,
  isProductOutOfStock,
} from '../utils/format';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  products: Product[];
  onClose: () => void;
  onUpdateQty: (productId: string, nextQty: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
}

const STORE_WHATSAPP_NUMBER = STORE_CONTACTS.sales.whatsappNumber;
const STORE_SALES_PHONE = STORE_CONTACTS.sales.phone;

function normalizeArabicDigits(value: string): string {
  return value.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function buildCartWhatsappMessage(
  resolvedItems: { product: Product; quantity: number }[],
  subtotal: number,
  shippingFee: number,
  total: number
): string {
  const lines = [
    'السلام عليكم — طلب جديد من متجر الأمانة للأدوات الكهربائية والإضاءة الحديثة:',
    '',
    ...resolvedItems.map(
      ({ product, quantity }, i) =>
        `${i + 1}. ${product.name} (${product.sku}) — الكمية: ${quantity} × ${product.price} ج.م = ${
          product.price * quantity
        } ج.م`
    ),
    '',
    `المجموع الفرعي: ${subtotal} ج.م`,
    `مصاريف الشحن: ${shippingFee} ج.م`,
    `الإجمالي: ${total} ج.م`,
  ];
  return lines.join('\n');
}

function buildConfirmedOrderWhatsappMessage(order: Order): string {
  const lines = [
    `طلب جديد رقم: ${order.orderNumber} — متجر الأمانة للأدوات الكهربائية والإضاءة الحديثة`,
    '',
    `العميل: ${order.customerName}`,
    `الهاتف: ${order.phone}`,
    `العنوان: ${order.city} — ${order.address}`,
    ...(order.notes ? [`ملاحظات: ${order.notes}`] : []),
    '',
    'المنتجات:',
    ...order.items.map(
      (item, i) =>
        `${i + 1}. ${item.name} (${item.sku}) — الكمية: ${item.quantity} × ${item.price} ج.م = ${
          item.price * item.quantity
        } ج.م`
    ),
    '',
    `المجموع الفرعي: ${order.subtotal} ج.م`,
    `مصاريف الشحن: ${order.shippingFee} ج.م`,
    `الإجمالي المستحق عند الاستلام: ${order.total} ج.م`,
  ];
  return lines.join('\n');
}

function openExternalLink(url: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function CartDrawer({
  open,
  items,
  products,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
}: CartDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [copied, setCopied] = useState(false);

  // Reset to cart view cleanly whenever drawer reopens
  useEffect(() => {
    if (open) {
      setErrorMsg('');
      setCopied(false);
      if (step !== 'confirmed') {
        setStep('cart');
      }
    }
  }, [open]);

  if (!open) return null;

  const resolvedItems = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      return product ? { ...item, product } : null;
    })
    .filter((x): x is { productId: string; quantity: number; product: Product } => x !== null);

  const subtotal = resolvedItems.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const shippingFee = resolvedItems.length > 0 ? 60 : 0;
  const total = subtotal + shippingFee;

  const instantWhatsappUrl =
    resolvedItems.length > 0
      ? `https://wa.me/${STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(
          buildCartWhatsappMessage(resolvedItems, subtotal, shippingFee, total)
        )}`
      : `https://wa.me/${STORE_WHATSAPP_NUMBER}`;

  const confirmedWhatsappText = confirmedOrder
    ? buildConfirmedOrderWhatsappMessage(confirmedOrder)
    : '';
  const confirmedWhatsappUrl = confirmedOrder
    ? `https://wa.me/${STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(confirmedWhatsappText)}`
    : '';

  const resetAndClose = () => {
    setErrorMsg('');
    setCopied(false);
    setStep('cart');
    setConfirmedOrder(null);
    onClose();
  };

  const handleCopyOrder = async () => {
    if (!confirmedWhatsappText) return;
    try {
      await navigator.clipboard.writeText(confirmedWhatsappText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = customerName.trim();
    const cleanPhone = normalizeArabicDigits(phone.trim());
    const phoneDigits = cleanPhone.replace(/\D/g, '');
    const cleanCity = city.trim();
    const cleanAddress = address.trim();

    if (cleanName.length < 2) {
      setErrorMsg('يرجى إدخال الاسم الكامل.');
      return;
    }
    if (phoneDigits.length < 7) {
      setErrorMsg('يرجى إدخال رقم هاتف صحيح للتواصل (٧ أرقام على الأقل).');
      return;
    }
    if (cleanCity.length < 2) {
      setErrorMsg('يرجى إدخال المحافظة أو المدينة.');
      return;
    }
    if (cleanAddress.length < 3) {
      setErrorMsg('يرجى إدخال العنوان التفصيلي للتوصيل.');
      return;
    }
    if (resolvedItems.length === 0) {
      setErrorMsg('سلة المشتريات فارغة.');
      return;
    }

    setSubmitting(true);
    try {
      const savedOrder = await createOrderDoc({
        customerName: cleanName,
        phone: cleanPhone,
        city: cleanCity,
        address: cleanAddress,
        notes: notes.trim(),
        items: resolvedItems.map((item) => ({
          product: item.product,
          quantity: item.quantity,
        })),
      });

      const waUrl = `https://wa.me/${STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(
        buildConfirmedOrderWhatsappMessage(savedOrder)
      )}`;

      setConfirmedOrder(savedOrder);
      onClearCart();
      setCustomerName('');
      setPhone('');
      setCity('');
      setAddress('');
      setNotes('');
      setStep('confirmed');

      // Launch WhatsApp directly with the full order details
      openExternalLink(waUrl);
    } catch {
      setErrorMsg('تعذر حفظ الطلب في قاعدة البيانات، يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/60"
      role="dialog"
      aria-modal="true"
      aria-label="سلة التسوق"
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#0F2444] h-full flex flex-col border-r border-[#CBD5E1] dark:border-[#1E3A8A] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#CBD5E1] dark:border-[#1E3A8A] flex items-center justify-between shrink-0">
          <h2 className="text-lg font-bold text-[#1E3A8A] dark:text-white">
            {step === 'cart'
              ? 'سلة المشتريات'
              : step === 'checkout'
              ? 'بيانات التوصيل وتأكيد الطلب'
              : 'تم تأكيد الطلب بنجاح'}
          </h2>
          <button
            type="button"
            onClick={resetAndClose}
            className="w-10 h-10 flex items-center justify-center text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white rounded-lg cursor-pointer"
            aria-label="إغلاق السلة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        {step === 'confirmed' && confirmedOrder ? (
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="p-5 rounded-xl bg-[#EFF6FF] dark:bg-[#132B52] border border-[#BFDBFE] dark:border-[#2B4C8C]">
              <div className="flex items-center gap-2 text-[#1E3A8A] dark:text-[#93C5FD] font-bold mb-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>تم تأكيد وحفظ طلبك بنجاح</span>
              </div>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">
                رقم الطلب:{' '}
                <span className="font-mono font-bold text-[#0F172A] dark:text-white">
                  {confirmedOrder.orderNumber}
                </span>
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                إذا لم يُفتح تطبيق واتساب تلقائياً، اضغط الزر الأخضر بالأسفل لإرسال الفاتورة فوراً.
              </p>
            </div>

            <a
              href={confirmedWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-12 px-5 bg-[#15803D] text-white rounded-xl text-sm font-bold hover:bg-[#166534] transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              <MessageCircle className="w-5 h-5 shrink-0" />
              <span>إرسال الطلب الآن إلى واتساب المبيعات ({STORE_SALES_PHONE})</span>
            </a>

            <button
              type="button"
              onClick={handleCopyOrder}
              className="w-full h-10 px-4 border border-[#CBD5E1] dark:border-[#2B4C8C] bg-[#F8FAFC] dark:bg-[#132B52] text-[#334155] dark:text-[#E2E8F0] rounded-lg text-xs font-semibold hover:bg-[#E2E8F0] dark:hover:bg-[#1E3A8A] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copied ? 'تم نسخ تفاصيل الطلب' : 'نسخ نص الطلب'}</span>
            </button>

            <div className="border border-[#CBD5E1] dark:border-[#1E3A8A] rounded-xl p-4 space-y-3 bg-white dark:bg-[#132B52]/60">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">ملخص الفاتورة</h3>
              <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A8A]">
                {confirmedOrder.items.map((item) => (
                  <div
                    key={item.productId}
                    className="py-2.5 flex items-center justify-between text-sm gap-3"
                  >
                    <div>
                      <p className="font-medium text-[#0F172A] dark:text-white">{item.name}</p>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                        الكمية: {item.quantity} × {formatPrice(item.price)}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-[#1E3A8A] dark:text-[#93C5FD]">
                      {formatPrice(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E3A8A] flex items-center justify-between text-base font-bold text-[#0F172A] dark:text-white">
                <span>الإجمالي</span>
                <span className="font-mono tabular-nums text-[#DC2626] dark:text-[#FCA5A5]">
                  {formatPrice(confirmedOrder.total)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={resetAndClose}
              className="w-full h-11 px-6 bg-[#1E3A8A] text-white rounded-lg text-sm font-semibold hover:bg-[#1D4ED8] cursor-pointer"
            >
              متابعة التسوق
            </button>
          </div>
        ) : resolvedItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
            <ShoppingBag className="w-10 h-10 text-[#94A3B8] mb-3" strokeWidth={1.5} />
            <p className="text-base font-semibold text-[#0F172A] dark:text-white mb-1">
              سلة المشتريات فارغة
            </p>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
              تصفح وحدات الإضاءة والأدوات الكهربائية وأضف ما يناسب مشروعك.
            </p>
          </div>
        ) : step === 'cart' ? (
          <>
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A8A]">
                {resolvedItems.map(({ product, quantity }) => {
                  const out = isProductOutOfStock(product);
                  return (
                    <div key={product.id} className="py-4 flex gap-4">
                      <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#E2E8F0] dark:bg-[#132B52] shrink-0 border border-[#CBD5E1] dark:border-[#1E3A8A]">
                        <ProductImage
                          src={product.imageUrl}
                          alt={product.name}
                          outOfStock={out}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white line-clamp-2">
                            {product.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(product.id)}
                            className="text-[#64748B] dark:text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-[#FCA5A5] p-1 cursor-pointer"
                            aria-label={`حذف ${product.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-sm font-mono tabular-nums font-bold text-[#1E3A8A] dark:text-[#93C5FD] mt-1">
                          {formatPrice(product.price)}
                        </p>

                        <div className="flex items-center justify-between mt-3">
                          <div className="inline-flex items-center border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52]">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(product.id, quantity - 1)}
                              className="w-9 h-9 flex items-center justify-center text-[#0F172A] dark:text-white hover:bg-[#E2E8F0] dark:hover:bg-[#1E3A8A] cursor-pointer"
                              aria-label="إنقاص الكمية"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-8 text-center text-xs font-mono tabular-nums font-bold text-[#0F172A] dark:text-white">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              disabled={out || quantity >= product.stock}
                              onClick={() => onUpdateQty(product.id, quantity + 1)}
                              className="w-9 h-9 flex items-center justify-center text-[#0F172A] dark:text-white hover:bg-[#E2E8F0] dark:hover:bg-[#1E3A8A] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              aria-label="زيادة الكمية"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                            المتاح: {product.stock}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-5 sm:p-6 border-t border-[#CBD5E1] dark:border-[#1E3A8A] bg-[#F8FAFC] dark:bg-[#0B1E3D] space-y-3 shrink-0">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-[#475569] dark:text-[#CBD5E1]">
                  <span>المجموع الفرعي</span>
                  <span className="font-mono tabular-nums">{formatPrice(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#475569] dark:text-[#CBD5E1]">
                  <span>مصاريف الشحن</span>
                  <span className="font-mono tabular-nums">
                    {formatPrice(shippingFee)}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#CBD5E1] dark:border-[#1E3A8A] flex justify-between text-base font-bold text-[#0F172A] dark:text-white">
                  <span>الإجمالي</span>
                  <span className="font-mono tabular-nums text-[#1E3A8A] dark:text-[#93C5FD]">
                    {formatPrice(total)}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setStep('checkout');
                  }}
                  className="w-full h-11 px-5 bg-[#DC2626] text-white rounded-lg text-sm font-semibold hover:bg-[#B91C1C] transition-colors cursor-pointer"
                >
                  تأكيد الطلب وإرساله على واتساب
                </button>
                <a
                  href={instantWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-11 px-5 bg-[#15803D] text-white rounded-lg text-sm font-semibold hover:bg-[#166534] transition-colors flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>طلب سريع مباشر عبر واتساب المبيعات</span>
                </a>
              </div>
            </div>
          </>
        ) : (
          <form
            noValidate
            onSubmit={handleCheckoutSubmit}
            className="flex-1 flex flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-[#FEF2F2] dark:bg-[#450A0A]/60 border border-[#FECACA] dark:border-[#DC2626]/50 text-xs font-semibold text-[#DC2626] dark:text-[#FCA5A5] flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                  الاسم الكامل *
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="مثال: أحمد محمود"
                  className="w-full h-11 px-3.5 text-sm text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52] focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#93C5FD]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                  رقم الهاتف للتواصل *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="010XXXXXXXX"
                  className="w-full h-11 px-3.5 text-sm text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] font-mono border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52] focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#93C5FD]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                  المحافظة / المدينة *
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="مثال: القاهرة — مدينة نصر"
                  className="w-full h-11 px-3.5 text-sm text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52] focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#93C5FD]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                  العنوان التفصيلي *
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="اسم الشارع، رقم العقار، الدور..."
                  className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52] focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#93C5FD]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                  ملاحظات إضافية (اختياري)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ميعاد مناسب للتسليم أو تفاصيل التركيب"
                  className="w-full h-11 px-3.5 text-sm text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] border border-[#CBD5E1] dark:border-[#2B4C8C] rounded-lg bg-[#F8FAFC] dark:bg-[#132B52] focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#93C5FD]"
                />
              </div>

              <div className="p-3.5 rounded-lg bg-[#EFF6FF] dark:bg-[#132B52] border border-[#DBEAFE] dark:border-[#2B4C8C] text-xs text-[#1E3A8A] dark:text-[#BFDBFE]">
                عند الضغط على تأكيد وإرسال، يتم حفظ الطلب في قاعدة البيانات وفتح واتساب المبيعات مباشرة بإجمالي الفاتورة.
              </div>
            </div>

            <div className="p-5 sm:p-6 border-t border-[#CBD5E1] dark:border-[#1E3A8A] bg-[#F8FAFC] dark:bg-[#0B1E3D] space-y-3 shrink-0">
              <div className="flex justify-between text-sm font-bold text-[#0F172A] dark:text-white">
                <span>الإجمالي النهائي</span>
                <span className="font-mono tabular-nums text-[#1E3A8A] dark:text-[#93C5FD]">
                  {formatPrice(total)}
                </span>
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setStep('cart');
                  }}
                  className="h-11 px-4 border border-[#CBD5E1] dark:border-[#2B4C8C] bg-white dark:bg-[#132B52] text-[#0F172A] dark:text-white rounded-lg text-sm font-semibold hover:bg-[#E2E8F0] dark:hover:bg-[#1E3A8A] cursor-pointer"
                >
                  رجوع
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-11 px-4 bg-[#15803D] text-white rounded-lg text-sm font-bold hover:bg-[#166534] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>{submitting ? 'جاري التأكيد...' : 'تأكيد وإرسال للواتساب'}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
