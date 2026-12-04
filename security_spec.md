# Security Specification & Invariants

## 1. Data Invariants
1. **Default Deny**: All unmatched paths in Firestore reject reads and writes.
2. **Admin-Only Catalog Mutations**: Only the verified store admin (`elamanastore57@gmail.com` with `email_verified == true`, or a verified user listed in `/admins/{uid}`) may create, update, or delete documents in `/categories` and `/products`.
3. **Public Read Isolation**: `/categories` and `/products` are readable by storefront shoppers; `/orders` contains customer PII (`customerName`, `phone`, `address`, `city`) and is strictly readable and updatable ONLY by the verified admin.
4. **Checkout Order Integrity**: Public shoppers may only `create` an order in `/orders/{orderId}` with `status == 'pending'`, `shippingFee == 60`, `total == subtotal + 60`, valid bounded `items` (`1..30`), valid `isValidId(orderId)`, and `createdAt == request.time`.
5. **Strict Key & Type Enforcement**: Every `create` uses `keys().hasAll(...) && keys().hasOnly(...)`; every `update` validates `isValidEntity(incoming())`, checks `affectedKeys().hasOnly(...)`, preserves immutable `id` and `createdAt`, and requires `updatedAt == request.time`.
6. **Safe URL & Size Guards**: Every string field enforces `.size() <= MAX`, IDs match `^[a-zA-Z0-9_-]+$`, and `imageUrl` only accepts `https://`, `http://`, `/src/assets/images/`, or `/uploads/`.

## 2. The "Dirty Dozen" Attack Payloads (All Expected: PERMISSION_DENIED)
1. **Unauthenticated Product Create**: Guest attempts `create /products/p1` -> Denied (`isAdmin()` required).
2. **Unverified Email Admin Spoof**: User with `email: "elamanastore57@gmail.com"` and `email_verified: false` attempts `create /products/p1` -> Denied.
3. **Non-Admin Authenticated Write**: Random Google user `attacker@gmail.com` attempts `delete /products/prod-1` -> Denied.
4. **Shadow Field Injection on Product Create**: Admin attempts `create /products/p1` with extra `isVerified: true` -> Denied (`keys().hasOnly(...)`).
5. **ID Poisoning**: Admin attempts `create /products/../../../etc/passwd` -> Denied (`isValidId` rejects `/`, `.`).
6. **JavaScript/Data URI Injection**: Admin attempts `create /products/p1` with `imageUrl: "javascript:alert(1)"` or `"data:text/html,..."` -> Denied.
7. **Timestamp Forgery on Product Create**: Admin passes client-forged `createdAt` != `request.time` -> Denied.
8. **Immutable `createdAt` Tampering on Update**: Admin alters `createdAt` during `update /products/p1` -> Denied.
9. **Public Order PII Read/List**: Non-admin user attempts `get /orders/ord-1` or `list /orders` -> Denied (`isAdmin()` required).
10. **Order Status Bypass on Create**: Shopper creates `/orders/ord-1` with `status: "shipped"` instead of `"pending"` -> Denied.
11. **Order Shipping Fee Tampering**: Shopper creates `/orders/ord-1` with `shippingFee: 0` or `total != subtotal + 60` -> Denied.
12. **Self-Assigned Admin Escalation**: Non-admin attempts `create /admins/attacker-uid` -> Denied (`allow write: if false`).
