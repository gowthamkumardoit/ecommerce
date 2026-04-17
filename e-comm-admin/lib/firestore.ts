import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  arrayUnion,
  Timestamp,
  type DocumentData,
  type QueryConstraint,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import type {
  Announcement,
  AuditLog,
  Banner,
  Category,
  Coupon,
  EmailTemplate,
  InventoryLog,
  NewsletterSubscriber,
  Order,
  Product,
  Review,
  Segment,
  ShippingZone,
  StoreSettings,
  SearchQuery,
  UserProfile,
  AdminRole,
} from "./types";

// ============ PRODUCTS ============

export async function getProducts(constraints: QueryConstraint[] = []) {
  const q = query(collection(db, "products"), ...constraints);
  const snapshot = await getDocs(q);
  return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as (Product & { id: string })[];
}

export async function getProductById(id: string) {
  const snap = await getDoc(doc(db, "products", id));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as Product & { id: string };
}

export async function getProductBySlug(slug: string) {
  const q = query(collection(db, "products"), where("slug", "==", slug), limit(1));
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;
  return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as Product & { id: string };
}

export async function createProduct(data: Omit<Product, "id" | "createdAt" | "updatedAt">) {
  const docRef = await addDoc(collection(db, "products"), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateProduct(id: string, data: Partial<DocumentData>) {
  await updateDoc(doc(db, "products", id), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteProduct(id: string) {
  await deleteDoc(doc(db, "products", id));
}

// ============ CATEGORIES ============

export async function getCategories() {
  const snapshot = await getDocs(collection(db, "categories"));
  return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as (Category & { id: string })[];
}

export async function createCategory(data: Omit<Category, "id">) {
  const docRef = await addDoc(collection(db, "categories"), data);
  return docRef.id;
}

export async function updateCategory(id: string, data: Partial<Category>) {
  await updateDoc(doc(db, "categories", id), data);
}

export async function deleteCategory(id: string) {
  await deleteDoc(doc(db, "categories", id));
}

// ============ ORDERS ============

export async function getAllOrders() {
  const q = query(collection(db, "orders"), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as (Order & { id: string })[];
}

export async function getOrdersByCouponCode(code: string) {
  const q = query(collection(db, "orders"), where("couponCode", "==", code.toUpperCase().trim()));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as (Order & { id: string })[];
}

export async function getOrderById(id: string) {
  const snap = await getDoc(doc(db, "orders", id));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as Order & { id: string };
}

export async function updateOrderStatus(orderId: string, status: Order["status"]) {
  await updateDoc(doc(db, "orders", orderId), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export async function updateOrderPaymentStatus(orderId: string, paymentStatus: Order["paymentStatus"]) {
  await updateDoc(doc(db, "orders", orderId), {
    paymentStatus,
    updatedAt: serverTimestamp(),
  });
}

// ============ REVIEWS ============

export async function getReviewsByProduct(productId: string) {
  const q = query(
    collection(db, "reviews"),
    where("productId", "==", productId),
    orderBy("createdAt", "desc")
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as (Review & { id: string })[];
}

export async function deleteReview(id: string) {
  await deleteDoc(doc(db, "reviews", id));
}

// ============ USER PROFILE ============

export async function getUserProfile(userId: string) {
  const snap = await getDoc(doc(db, "users", userId));
  if (!snap.exists()) return null;
  return { uid: snap.id, ...snap.data() } as UserProfile;
}

export async function updateUserProfile(userId: string, data: Partial<DocumentData>) {
  await updateDoc(doc(db, "users", userId), data);
}

export async function setUserRole(userId: string, role: UserProfile["role"]) {
  await updateDoc(doc(db, "users", userId), { role });
}

export async function getAllUsers() {
  const snapshot = await getDocs(collection(db, "users"));
  return snapshot.docs.map((doc) => ({ uid: doc.id, ...doc.data() })) as UserProfile[];
}

// ============ MASTER DATA (metadata) ============

export type MetadataType = "fabrics" | "tags" | "occasions";

export async function getMetadata(type: MetadataType): Promise<string[]> {
  const snap = await getDoc(doc(db, "metadata", type));
  if (!snap.exists()) return [];
  const data = snap.data() as { values?: unknown };
  return Array.isArray(data.values) ? (data.values.filter((v) => typeof v === "string") as string[]) : [];
}

export async function getAllMetadata(): Promise<Record<MetadataType, string[]>> {
  const [fabrics, tags, occasions] = await Promise.all([
    getMetadata("fabrics"),
    getMetadata("tags"),
    getMetadata("occasions"),
  ]);
  return { fabrics, tags, occasions };
}

export async function setMetadata(type: MetadataType, values: string[]): Promise<void> {
  const clean = Array.from(new Set(values.map((v) => v.trim()).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b)
  );
  await setDoc(doc(db, "metadata", type), { values: clean });
}

// ============ AUDIT LOG ============

export async function writeAudit(
  action: string,
  opts: { target?: string; targetId?: string; metadata?: Record<string, unknown> } = {}
): Promise<void> {
  try {
    const u = auth.currentUser;
    await addDoc(collection(db, "audit_logs"), {
      actorId: u?.uid || "system",
      actorEmail: u?.email || "system",
      action,
      target: opts.target || null,
      targetId: opts.targetId || null,
      metadata: opts.metadata || null,
      createdAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

export async function getAuditLogs(max = 200) {
  const q = query(collection(db, "audit_logs"), orderBy("createdAt", "desc"), limit(max));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (AuditLog & { id: string })[];
}

// ============ COUPONS ============

export async function getCoupons() {
  const snap = await getDocs(query(collection(db, "coupons"), orderBy("createdAt", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (Coupon & { id: string })[];
}

export async function createCoupon(data: Omit<Coupon, "id" | "usedCount" | "createdAt">) {
  const payload: DocumentData = {
    ...data,
    code: data.code.toUpperCase().trim(),
    usedCount: 0,
    createdAt: serverTimestamp(),
  };
  if (data.expiresAt) payload.expiresAt = Timestamp.fromDate(new Date(data.expiresAt));
  const ref = await addDoc(collection(db, "coupons"), payload);
  await writeAudit("coupon.create", { target: "coupon", targetId: ref.id, metadata: { code: payload.code } });
  return ref.id;
}

export async function updateCoupon(id: string, data: Partial<Coupon>) {
  const payload: DocumentData = { ...data };
  if (data.code) payload.code = data.code.toUpperCase().trim();
  if (data.expiresAt) payload.expiresAt = Timestamp.fromDate(new Date(data.expiresAt));
  await updateDoc(doc(db, "coupons", id), payload);
  await writeAudit("coupon.update", { target: "coupon", targetId: id });
}

export async function deleteCoupon(id: string) {
  await deleteDoc(doc(db, "coupons", id));
  await writeAudit("coupon.delete", { target: "coupon", targetId: id });
}

// ============ BANNERS ============

export async function getBanners() {
  const snap = await getDocs(query(collection(db, "banners"), orderBy("order", "asc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (Banner & { id: string })[];
}

export async function createBanner(data: Omit<Banner, "id">) {
  const payload: DocumentData = { ...data };
  if (data.startsAt) payload.startsAt = Timestamp.fromDate(new Date(data.startsAt));
  if (data.endsAt) payload.endsAt = Timestamp.fromDate(new Date(data.endsAt));
  const ref = await addDoc(collection(db, "banners"), payload);
  await writeAudit("banner.create", { target: "banner", targetId: ref.id });
  return ref.id;
}

export async function updateBanner(id: string, data: Partial<Banner>) {
  const payload: DocumentData = { ...data };
  if (data.startsAt) payload.startsAt = Timestamp.fromDate(new Date(data.startsAt));
  if (data.endsAt) payload.endsAt = Timestamp.fromDate(new Date(data.endsAt));
  await updateDoc(doc(db, "banners", id), payload);
  await writeAudit("banner.update", { target: "banner", targetId: id });
}

export async function deleteBanner(id: string) {
  await deleteDoc(doc(db, "banners", id));
  await writeAudit("banner.delete", { target: "banner", targetId: id });
}

// ============ ANNOUNCEMENTS ============

export async function getAnnouncements() {
  const snap = await getDocs(collection(db, "announcements"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (Announcement & { id: string })[];
}

export async function createAnnouncement(data: Omit<Announcement, "id">) {
  const payload: DocumentData = { ...data };
  if (data.startsAt) payload.startsAt = Timestamp.fromDate(new Date(data.startsAt));
  if (data.endsAt) payload.endsAt = Timestamp.fromDate(new Date(data.endsAt));
  const ref = await addDoc(collection(db, "announcements"), payload);
  await writeAudit("announcement.create", { targetId: ref.id });
  return ref.id;
}

export async function updateAnnouncement(id: string, data: Partial<Announcement>) {
  const payload: DocumentData = { ...data };
  if (data.startsAt) payload.startsAt = Timestamp.fromDate(new Date(data.startsAt));
  if (data.endsAt) payload.endsAt = Timestamp.fromDate(new Date(data.endsAt));
  await updateDoc(doc(db, "announcements", id), payload);
}

export async function deleteAnnouncement(id: string) {
  await deleteDoc(doc(db, "announcements", id));
}

// ============ SHIPPING ZONES ============

export async function getShippingZones() {
  const snap = await getDocs(collection(db, "shipping_zones"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (ShippingZone & { id: string })[];
}

export async function createShippingZone(data: Omit<ShippingZone, "id">) {
  const ref = await addDoc(collection(db, "shipping_zones"), data);
  await writeAudit("shipping_zone.create", { targetId: ref.id });
  return ref.id;
}

export async function updateShippingZone(id: string, data: Partial<ShippingZone>) {
  await updateDoc(doc(db, "shipping_zones", id), data);
}

export async function deleteShippingZone(id: string) {
  await deleteDoc(doc(db, "shipping_zones", id));
}

// ============ REVIEWS MODERATION ============

export async function getAllReviews(max = 500) {
  const q = query(collection(db, "reviews"), orderBy("createdAt", "desc"), limit(max));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (Review & { id: string })[];
}

export async function updateReviewStatus(id: string, status: "pending" | "approved" | "rejected") {
  await updateDoc(doc(db, "reviews", id), { status });
  await writeAudit("review.moderate", { target: "review", targetId: id, metadata: { status } });
}

export async function setReviewReply(id: string, reply: string) {
  await updateDoc(doc(db, "reviews", id), { adminReply: reply });
}

// ============ NEWSLETTER ============

export async function getNewsletterSubscribers() {
  const q = query(collection(db, "newsletter_subscribers"), orderBy("createdAt", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (NewsletterSubscriber & { id: string })[];
}

export async function deleteNewsletterSubscriber(id: string) {
  await deleteDoc(doc(db, "newsletter_subscribers", id));
}

// ============ EMAIL TEMPLATES ============

export async function getEmailTemplate(type: string) {
  const snap = await getDoc(doc(db, "email_templates", type));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as EmailTemplate & { id: string }) : null;
}

export async function getAllEmailTemplates() {
  const snap = await getDocs(collection(db, "email_templates"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (EmailTemplate & { id: string })[];
}

export async function saveEmailTemplate(type: string, subject: string, body: string) {
  await setDoc(doc(db, "email_templates", type), {
    type,
    subject,
    body,
    updatedAt: serverTimestamp(),
  });
  await writeAudit("email_template.save", { targetId: type });
}

// ============ SETTINGS ============

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: "Drape",
  tagline: "Sarees for Every Story",
  currency: "INR",
  taxPercent: 0,
  lowStockThreshold: 5,
};

export async function getSettings(): Promise<StoreSettings> {
  const snap = await getDoc(doc(db, "settings", "general"));
  if (!snap.exists()) return DEFAULT_SETTINGS;
  return { ...DEFAULT_SETTINGS, ...snap.data() } as StoreSettings;
}

export async function saveSettings(data: Partial<StoreSettings>) {
  await setDoc(doc(db, "settings", "general"), data, { merge: true });
  await writeAudit("settings.save");
}

// ============ SEGMENTS ============

export async function getSegments() {
  const snap = await getDocs(collection(db, "segments"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (Segment & { id: string })[];
}

export async function createSegment(data: Omit<Segment, "id" | "createdAt">) {
  const ref = await addDoc(collection(db, "segments"), { ...data, createdAt: serverTimestamp() });
  return ref.id;
}

export async function deleteSegment(id: string) {
  await deleteDoc(doc(db, "segments", id));
}

// ============ INVENTORY LOG ============

export async function adjustStock(
  productId: string,
  productName: string,
  delta: number,
  reason: string,
  currentStock: number
) {
  const after = currentStock + delta;
  await updateDoc(doc(db, "products", productId), {
    stock: after,
    updatedAt: serverTimestamp(),
  });
  await addDoc(collection(db, "inventory_logs"), {
    productId,
    productName,
    change: delta,
    reason,
    beforeStock: currentStock,
    afterStock: after,
    actorId: auth.currentUser?.uid || "system",
    createdAt: serverTimestamp(),
  });
  await writeAudit("inventory.adjust", {
    target: "product",
    targetId: productId,
    metadata: { delta, reason },
  });
}

export async function getInventoryLogs(max = 200) {
  const q = query(collection(db, "inventory_logs"), orderBy("createdAt", "desc"), limit(max));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (InventoryLog & { id: string })[];
}

// ============ SEARCH QUERIES ============

export async function getSearchQueries(max = 500) {
  const q = query(collection(db, "search_queries"), orderBy("createdAt", "desc"), limit(max));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (SearchQuery & { id: string })[];
}

// ============ ORDER OPS ============

export async function setOrderTracking(
  orderId: string,
  data: { courier?: string; trackingNumber?: string; trackingUrl?: string }
) {
  await updateDoc(doc(db, "orders", orderId), {
    ...data,
    status: "shipped",
    shippedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await writeAudit("order.ship", { target: "order", targetId: orderId, metadata: data });
}

export async function addOrderNote(orderId: string, text: string) {
  const u = auth.currentUser;
  await updateDoc(doc(db, "orders", orderId), {
    notes: arrayUnion({
      text,
      actorId: u?.uid || "system",
      actorEmail: u?.email || "system",
      createdAt: Timestamp.now(),
    }),
    updatedAt: serverTimestamp(),
  });
}

export async function refundOrder(
  orderId: string,
  amount: number,
  reason: string,
  full: boolean
) {
  const payload: DocumentData = {
    refundAmount: amount,
    refundReason: reason,
    refundedAt: serverTimestamp(),
    paymentStatus: full ? "refunded" : "partially_refunded",
    updatedAt: serverTimestamp(),
  };
  if (full) payload.status = "refunded";
  await updateDoc(doc(db, "orders", orderId), payload);
  await writeAudit("order.refund", {
    target: "order",
    targetId: orderId,
    metadata: { amount, reason, full },
  });
}

export async function cancelOrder(orderId: string, reason: string) {
  await updateDoc(doc(db, "orders", orderId), {
    status: "cancelled",
    cancelReason: reason,
    cancelledAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await writeAudit("order.cancel", { target: "order", targetId: orderId, metadata: { reason } });
}

// ============ ABANDONED CARTS ============
// Stored as `carts/{userId}` with items and updatedAt.
export interface AbandonedCart {
  id: string;
  userId: string;
  email?: string;
  displayName?: string;
  items: { productId: string; name: string; price: number; quantity: number; image?: string }[];
  total: number;
  updatedAt: Date;
}

export async function getAbandonedCarts(olderThanHours = 2) {
  const cutoff = new Date(Date.now() - olderThanHours * 3600 * 1000);
  const q = query(collection(db, "carts"), orderBy("updatedAt", "desc"));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as AbandonedCart & { id: string })
    .filter((c) => {
      const u = c.updatedAt as unknown as { toDate?: () => Date } | Date | string | undefined;
      if (!u) return false;
      const date = u instanceof Date ? u : typeof u === "string" ? new Date(u) : u.toDate?.();
      return date ? date < cutoff : false;
    });
}

// ============ ADMIN NOTIFICATIONS ============

export async function getNotifications(limitCount = 30) {
  try {
    const q = query(
      collection(db, "admin_notifications"),
      orderBy("createdAt", "desc"),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (import("./types").AdminNotification & { id: string })[];
  } catch {
    return [];
  }
}

export async function getUnreadNotificationCount(): Promise<number> {
  try {
    const q = query(
      collection(db, "admin_notifications"),
      where("read", "==", false)
    );
    const snap = await getDocs(q);
    return snap.size;
  } catch {
    return 0;
  }
}

export async function markNotificationRead(notificationId: string) {
  await updateDoc(doc(db, "admin_notifications", notificationId), { read: true });
}

export async function markAllNotificationsRead() {
  try {
    const q = query(
      collection(db, "admin_notifications"),
      where("read", "==", false)
    );
    const snap = await getDocs(q);
    const promises = snap.docs.map((d) =>
      updateDoc(doc(db, "admin_notifications", d.id), { read: true })
    );
    await Promise.all(promises);
  } catch {
    // non-fatal
  }
}

export async function deleteNotification(notificationId: string) {
  await deleteDoc(doc(db, "admin_notifications", notificationId));
}

export async function createNotification(data: {
  type: import("./types").NotificationType;
  title: string;
  message: string;
  href?: string;
}) {
  await addDoc(collection(db, "admin_notifications"), {
    type: data.type,
    title: data.title,
    message: data.message,
    href: data.href || null,
    read: false,
    createdAt: serverTimestamp(),
  });
}

// ============ ROLES ============

export async function setUserRoleExtended(userId: string, role: AdminRole | "customer") {
  await updateDoc(doc(db, "users", userId), { role });
  await writeAudit("user.role", { target: "user", targetId: userId, metadata: { role } });
}

