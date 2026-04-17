export interface ProductVariant {
  id: string;
  sku?: string;
  size?: string;
  color?: string;
  price?: number;
  compareAtPrice?: number;
  stock: number;
  image?: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  compareAtPrice?: number;
  category: string;
  subcategory?: string;
  fabric?: string;
  color: string[];
  sizes: string[];
  images: string[];
  tryOnImage?: string;
  stock: number;
  featured: boolean;
  bestseller: boolean;
  tags: string[];
  occasion?: string[];
  createdAt: Date;
  updatedAt: Date;
  views?: number;
  lowStockThreshold?: number;
  variants?: ProductVariant[];
  highlights?: string[];
  careInstructions?: string[];
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  image: string;
  size: string;
  color: string;
  quantity: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  photoURL?: string;
  addresses: Address[];
  wishlist: string[];
  role: "customer" | AdminRole;
  createdAt: Date;
}

export interface Address {
  id: string;
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface Order {
  id: string;
  userId: string;
  items: CartItem[];
  total: number;
  subtotal: number;
  shipping: number;
  discount: number;
  couponCode?: string;
  status: "placed" | "confirmed" | "shipped" | "delivered" | "cancelled" | "refunded";
  paymentId?: string;
  paymentStatus: "pending" | "paid" | "failed" | "refunded" | "partially_refunded";
  shippingAddress: Address;
  courier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  shippedAt?: Date;
  cancelledAt?: Date;
  cancelReason?: string;
  refundAmount?: number;
  refundReason?: string;
  refundedAt?: Date;
  notes?: {
    text: string;
    actorId?: string;
    actorEmail?: string;
    createdAt: Date;
  }[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  parentId?: string;
}

export interface Review {
  id: string;
  userId: string;
  userName: string;
  productId: string;
  rating: number;
  comment: string;
  images?: string[];
  video?: string;
  status?: "pending" | "approved" | "rejected";
  adminReply?: string;
  createdAt: Date;
}

export type AdminRole = "admin" | "editor" | "fulfilment" | "viewer";

export interface Coupon {
  id: string;
  code: string;
  type: "percent" | "flat";
  value: number;
  minCart?: number;
  maxDiscount?: number;
  usageLimit?: number;
  usedCount: number;
  perUserLimit?: number;
  expiresAt?: Date | null;
  active: boolean;
  createdAt: Date;
}

export interface Banner {
  id: string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
  image: string;
  order: number;
  active: boolean;
  startsAt?: Date | null;
  endsAt?: Date | null;
}

export interface Announcement {
  id: string;
  text: string;
  href?: string;
  active: boolean;
  startsAt?: Date | null;
  endsAt?: Date | null;
}

export interface ShippingZone {
  id: string;
  name: string;
  states: string[];
  pincodePrefixes?: string[];
  rate: number;
  freeAbove?: number;
  active: boolean;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  createdAt: Date;
  source?: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  target?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export interface InventoryLog {
  id: string;
  productId: string;
  productName?: string;
  change: number;
  reason: string;
  beforeStock: number;
  afterStock: number;
  actorId?: string;
  createdAt: Date;
}

export interface SearchQuery {
  id: string;
  query: string;
  resultCount: number;
  userId?: string;
  createdAt: Date;
}

export interface Segment {
  id: string;
  name: string;
  description?: string;
  filter: {
    minSpent?: number;
    maxSpent?: number;
    minOrders?: number;
    maxOrders?: number;
    tag?: string;
    boughtCategory?: string;
  };
  createdAt: Date;
}

export interface EmailTemplate {
  id: string;
  type: "order_placed" | "order_shipped" | "order_delivered" | "welcome" | "abandoned_cart";
  subject: string;
  body: string;
  updatedAt: Date;
}

export interface StoreSettings {
  storeName: string;
  tagline?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  currency: string;
  taxPercent: number;
  social?: {
    instagram?: string;
    facebook?: string;
    twitter?: string;
    youtube?: string;
  };
  seo?: {
    defaultTitle?: string;
    defaultDescription?: string;
  };
  lowStockThreshold: number;
  announcementBar?: string;
}

export interface OrderNote {
  text: string;
  actorId?: string;
  actorEmail?: string;
  createdAt: Date;
}

export interface Tracking {
  courier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  shippedAt?: Date;
}

export type ReturnStatus =
  | "requested"
  | "approved"
  | "rejected"
  | "received"
  | "refunded"
  | "cancelled";

export interface ReturnItem {
  productId: string;
  name: string;
  size?: string;
  color?: string;
  quantity: number;
  price: number;
  reason?: string;
}

export interface Return {
  id: string;
  orderId: string;
  userId: string;
  customerEmail?: string;
  items: ReturnItem[];
  reason: string;
  refundAmount: number;
  restock: boolean;
  status: ReturnStatus;
  adminNote?: string;
  trackingNumber?: string;
  courier?: string;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt?: Date | null;
}

export interface ContentPage {
  id: string;
  slug: string;
  title: string;
  body: string;
  metaTitle?: string;
  metaDescription?: string;
  published: boolean;
  updatedAt: Date;
  createdAt: Date;
}

export type QuestionStatus = "pending" | "answered" | "rejected";

export interface ProductQuestion {
  id: string;
  productId: string;
  productName?: string;
  userId?: string;
  userName: string;
  userEmail?: string;
  question: string;
  answer?: string;
  status: QuestionStatus;
  answeredBy?: string;
  answeredAt?: Date | null;
  createdAt: Date;
}

export interface Integrations {
  razorpay?: {
    keyId?: string;
    keySecret?: string;
    webhookSecret?: string;
    enabled: boolean;
  };
  shiprocket?: {
    email?: string;
    password?: string;
    pickupPostcode?: string;
    enabled: boolean;
  };
  meta?: {
    pixelId?: string;
    accessToken?: string;
    enabled: boolean;
  };
  googleMerchant?: {
    merchantId?: string;
    feedUrl?: string;
    enabled: boolean;
  };
  resend?: {
    apiKey?: string;
    fromEmail?: string;
    enabled: boolean;
  };
  updatedAt?: Date;
}

// ============ ADMIN NOTIFICATIONS ============

export type NotificationType =
  | "new_order"
  | "order_cancelled"
  | "low_stock"
  | "new_review"
  | "new_question"
  | "return_request"
  | "new_customer"
  | "payment_failed"
  | "system";

export interface AdminNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  href?: string;
  read: boolean;
  createdAt: Date;
}
