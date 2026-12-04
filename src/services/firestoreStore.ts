import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type {
  CategoryItem,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  ProductPayload,
} from '../types';

const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const SAFE_IMAGE_PATTERN = /^(https?:\/\/|\/src\/assets\/images\/|\/uploads\/).*/;

export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLength);
}

export function isValidDocId(id: string): boolean {
  return id.length >= 2 && id.length <= 64 && ID_PATTERN.test(id);
}

export function isSafeImageUrl(url: string): boolean {
  if (!url || url.length < 5 || url.length > 600) return false;
  if (url.includes('..')) return false;
  return SAFE_IMAGE_PATTERN.test(url);
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: unknown }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export function subscribeCategories(
  onData: (categories: CategoryItem[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'categories';
  const q = query(collection(db, path), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CategoryItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: typeof data.id === 'string' ? data.id : d.id,
          name: typeof data.name === 'string' ? data.name : '',
          createdAt: timestampToIso(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error already logged with structured context
      }
    }
  );
}

export function subscribeProducts(
  onData: (products: Product[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'products';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Product[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: typeof data.id === 'string' ? data.id : d.id,
          name: typeof data.name === 'string' ? data.name : '',
          sku: typeof data.sku === 'string' ? data.sku : '',
          category: typeof data.category === 'string' ? data.category : 'general',
          price: Number(data.price) || 0,
          stock: Math.max(0, Math.floor(Number(data.stock) || 0)),
          markedOutOfStock: Boolean(data.markedOutOfStock),
          specs: typeof data.specs === 'string' ? data.specs : '',
          warranty: typeof data.warranty === 'string' ? data.warranty : 'ضمان سنة',
          description: typeof data.description === 'string' ? data.description : '',
          imageUrl:
            typeof data.imageUrl === 'string'
              ? data.imageUrl
              : '/src/assets/images/product_pendant_lamp_1796402375461.jpg',
          featured: Boolean(data.featured),
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error already logged with structured context
      }
    }
  );
}

export function subscribeOrders(
  onData: (orders: Order[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Order[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: typeof data.id === 'string' ? data.id : d.id,
          orderNumber: typeof data.orderNumber === 'string' ? data.orderNumber : d.id,
          customerName: typeof data.customerName === 'string' ? data.customerName : '',
          phone: typeof data.phone === 'string' ? data.phone : '',
          address: typeof data.address === 'string' ? data.address : '',
          city: typeof data.city === 'string' ? data.city : '',
          notes: typeof data.notes === 'string' ? data.notes : '',
          items: Array.isArray(data.items) ? (data.items as OrderItem[]) : [],
          subtotal: Number(data.subtotal) || 0,
          shippingFee: Number(data.shippingFee) || 60,
          total: Number(data.total) || 0,
          status: (data.status as OrderStatus) || 'pending',
          createdAt: timestampToIso(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error already logged with structured context
      }
    }
  );
}

export async function createCategory(name: string): Promise<CategoryItem> {
  const cleanName = sanitizeText(name, 60);
  if (cleanName.length < 2) {
    throw new Error('اسم التصنيف يجب أن يكون حرفين على الأقل.');
  }
  const id = `cat-${crypto.randomUUID().slice(0, 8)}`;
  const path = `categories/${id}`;
  try {
    await setDoc(doc(db, 'categories', id), {
      id,
      name: cleanName,
      createdAt: serverTimestamp(),
    });
    return { id, name: cleanName, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCategoryDoc(categoryId: string): Promise<void> {
  const id = sanitizeText(categoryId, 64);
  if (!isValidDocId(id)) {
    throw new Error('معرّف التصنيف غير صالح.');
  }
  const path = `categories/${id}`;
  try {
    await deleteDoc(doc(db, 'categories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function normalizeProductPayload(
  payload: ProductPayload,
  categories: CategoryItem[]
): ProductPayload {
  const name = sanitizeText(payload.name, 140);
  const sku =
    sanitizeText(payload.sku, 50) ||
    `AM-${Math.floor(1000 + Math.random() * 9000)}`;
  const rawCategory = sanitizeText(payload.category, 64);
  const category =
    categories.some((c) => c.id === rawCategory)
      ? rawCategory
      : categories[0]?.id ?? 'general';
  const price = Math.round(Number(payload.price) * 100) / 100;
  const stock = payload.markedOutOfStock
    ? 0
    : Math.max(0, Math.min(100000, Math.floor(Number(payload.stock) || 0)));
  const markedOutOfStock = Boolean(payload.markedOutOfStock) || stock === 0;
  const specs = sanitizeText(payload.specs, 160);
  const warranty = sanitizeText(payload.warranty, 80) || 'ضمان سنة';
  const description = sanitizeText(payload.description, 1000);
  const rawImg = sanitizeText(payload.imageUrl, 600);
  const imageUrl =
    rawImg || '/src/assets/images/product_pendant_lamp_1796402375461.jpg';

  if (name.length < 2) {
    throw new Error('اسم المنتج يجب أن يكون حرفين على الأقل.');
  }
  if (!isValidDocId(category)) {
    throw new Error('التصنيف المختار غير صالح.');
  }
  if (!Number.isFinite(price) || price <= 0 || price > 1_000_000) {
    throw new Error('السعر يجب أن يكون رقماً موجباً صالحاً.');
  }
  if (!isSafeImageUrl(imageUrl)) {
    throw new Error('رابط الصورة غير صالح. استخدم رابط https://... أو صورة من الاستوديو.');
  }

  return {
    name,
    sku,
    category,
    price,
    stock,
    markedOutOfStock,
    specs,
    warranty,
    description,
    imageUrl,
    featured: Boolean(payload.featured),
  };
}

export async function createProductDoc(
  payload: ProductPayload,
  categories: CategoryItem[]
): Promise<Product> {
  const clean = normalizeProductPayload(payload, categories);
  const id = `prod-${crypto.randomUUID().slice(0, 8)}`;
  const path = `products/${id}`;
  const nowIso = new Date().toISOString();
  try {
    await setDoc(doc(db, 'products', id), {
      id,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      ...clean,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProductDoc(
  productId: string,
  payload: ProductPayload,
  categories: CategoryItem[],
  existingCreatedAt: string
): Promise<Product> {
  const id = sanitizeText(productId, 64);
  if (!isValidDocId(id)) {
    throw new Error('معرّف المنتج غير صالح.');
  }
  const clean = normalizeProductPayload(payload, categories);
  const path = `products/${id}`;
  try {
    await updateDoc(doc(db, 'products', id), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      ...clean,
      createdAt: existingCreatedAt,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateProductStockDoc(
  product: Product,
  stock: number,
  markedOutOfStock: boolean
): Promise<void> {
  const nextStock = markedOutOfStock
    ? 0
    : Math.max(0, Math.min(100000, Math.floor(stock)));
  const nextOut = markedOutOfStock || nextStock === 0;
  const path = `products/${product.id}`;
  try {
    await updateDoc(doc(db, 'products', product.id), {
      stock: nextStock,
      markedOutOfStock: nextOut,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProductDoc(productId: string): Promise<void> {
  const id = sanitizeText(productId, 64);
  if (!isValidDocId(id)) {
    throw new Error('معرّف المنتج غير صالح.');
  }
  const path = `products/${id}`;
  try {
    await deleteDoc(doc(db, 'products', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllProductsBatch(products: Product[]): Promise<void> {
  if (products.length === 0) return;
  const path = 'products';
  try {
    const batch = writeBatch(db);
    for (const p of products) {
      if (isValidDocId(p.id)) {
        batch.delete(doc(db, 'products', p.id));
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createOrderDoc(input: {
  customerName: string;
  phone: string;
  city: string;
  address: string;
  notes: string;
  items: { product: Product; quantity: number }[];
}): Promise<Order> {
  const customerName = sanitizeText(input.customerName, 100);
  const phone = sanitizeText(input.phone, 30);
  const city = sanitizeText(input.city, 60);
  const address = sanitizeText(input.address, 240);
  const notes = sanitizeText(input.notes, 300);

  const items: OrderItem[] = input.items.slice(0, 30).map(({ product, quantity }) => ({
    productId: sanitizeText(product.id, 64),
    name: sanitizeText(product.name, 140),
    sku: sanitizeText(product.sku, 50) || 'SKU',
    price: Math.round(Number(product.price) * 100) / 100,
    quantity: Math.max(1, Math.min(99, Math.floor(quantity))),
  }));

  if (items.length === 0) {
    throw new Error('سلة المشتريات فارغة.');
  }

  const subtotal =
    Math.round(
      items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100
    ) / 100;
  const shippingFee = 60;
  const total = subtotal + shippingFee;

  const id = `ord-${crypto.randomUUID().slice(0, 8)}`;
  const orderNumber = `AM-${Math.floor(10000 + Math.random() * 90000)}`;
  const path = `orders/${id}`;

  try {
    await setDoc(doc(db, 'orders', id), {
      id,
      orderNumber,
      customerName,
      phone,
      address,
      city,
      notes,
      items,
      subtotal,
      shippingFee,
      total,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    return {
      id,
      orderNumber,
      customerName,
      phone,
      address,
      city,
      notes,
      items,
      subtotal,
      shippingFee,
      total,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderStatusDoc(
  orderId: string,
  status: OrderStatus
): Promise<void> {
  const id = sanitizeText(orderId, 64);
  if (!isValidDocId(id)) {
    throw new Error('معرّف الطلب غير صالح.');
  }
  const path = `orders/${id}`;
  try {
    await updateDoc(doc(db, 'orders', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function importCatalogToFirestore(
  categories: CategoryItem[],
  products: Product[]
): Promise<{ importedCategories: number; importedProducts: number }> {
  const validCats: CategoryItem[] = [];
  for (const cat of categories) {
    const id = sanitizeText(cat.id, 64);
    const name = sanitizeText(cat.name, 60);
    if (isValidDocId(id) && name.length >= 2) {
      validCats.push({ id, name, createdAt: cat.createdAt });
    }
  }

  try {
    const catBatch = writeBatch(db);
    for (const cat of validCats) {
      catBatch.set(doc(db, 'categories', cat.id), {
        id: cat.id,
        name: cat.name,
        createdAt: serverTimestamp(),
      });
    }
    if (validCats.length > 0) {
      await catBatch.commit();
    }

    const catIds = new Set(validCats.map((c) => c.id));
    const prodBatch = writeBatch(db);
    let prodCount = 0;

    for (const p of products) {
      const id = sanitizeText(p.id, 64);
      const name = sanitizeText(p.name, 140);
      const sku = sanitizeText(p.sku, 50) || 'AM-100';
      const category = catIds.has(p.category)
        ? p.category
        : validCats[0]?.id ?? 'general';
      const price = Math.round(Number(p.price) * 100) / 100;
      const stock = p.markedOutOfStock
        ? 0
        : Math.max(0, Math.min(100000, Math.floor(Number(p.stock) || 0)));
      const imageUrl = isSafeImageUrl(p.imageUrl)
        ? p.imageUrl
        : '/src/assets/images/product_pendant_lamp_1796402375461.jpg';

      if (!isValidDocId(id) || name.length < 2 || !Number.isFinite(price) || price <= 0) {
        continue;
      }

      prodBatch.set(doc(db, 'products', id), {
        id,
        name,
        sku,
        category,
        price,
        stock,
        markedOutOfStock: Boolean(p.markedOutOfStock) || stock === 0,
        specs: sanitizeText(p.specs, 160),
        warranty: sanitizeText(p.warranty, 80) || 'ضمان سنة',
        description: sanitizeText(p.description, 1000),
        imageUrl,
        featured: Boolean(p.featured),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      prodCount += 1;
    }

    if (prodCount > 0) {
      await prodBatch.commit();
    }

    return { importedCategories: validCats.length, importedProducts: prodCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}
