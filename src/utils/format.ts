import type { CategoryItem, Product } from '../types';

export const STORE_CONTACTS = {
  sales: {
    label: 'المبيعات والطلبات',
    phone: '01063464342',
    whatsappUrl: 'https://wa.me/201063464342',
    whatsappNumber: '201063464342',
  },
  customerService: {
    label: 'خدمة العملاء',
    phone: '01021838479',
    whatsappUrl: 'https://wa.me/201021838479',
  },
  complaints: {
    label: 'الشكاوى والاستفسارات',
    phone: '01098454444',
    whatsappUrl: 'https://wa.me/201098454444',
  },
} as const;

export function getCategoryName(
  categories: CategoryItem[],
  categoryId: string
): string {
  const found = categories.find((c) => c.id === categoryId);
  return found ? found.name : 'عام';
}

export function formatPrice(amount: number): string {
  return `${new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2,
  }).format(amount)} ج.م`;
}

export function isProductOutOfStock(product: Product): boolean {
  return product.markedOutOfStock || product.stock <= 0;
}

export function isSafeDisplayUrl(url: string): boolean {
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

export const PRESET_IMAGES: { label: string; url: string }[] = [
  {
    label: 'ثريا حلقات نحاس',
    url: '/src/assets/images/product_pendant_lamp_1796402375461.jpg',
  },
  {
    label: 'طقم سبوت لايت',
    url: '/src/assets/images/product_spotlight_set_1796402374931.jpg',
  },
  {
    label: 'شنيور لاسلكي 18V',
    url: '/src/assets/images/product_cordless_drill_1796402375844.jpg',
  },
  {
    label: 'ملتيميتر ومفكات',
    url: '/src/assets/images/product_digital_multimeter_1796402375277.jpg',
  },
  {
    label: 'مفتاح لمس ذكي',
    url: '/src/assets/images/product_smart_switch_1796402376149.jpg',
  },
  {
    label: 'إضاءة خطية معلقة',
    url: '/src/assets/images/hero_lighting_showroom_1796402374811.jpg',
  },
];
