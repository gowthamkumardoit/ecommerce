"use client";

import {
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import type { Order, Product, UserProfile, AuditLog, AdminNotification } from "./types";

/**
 * Real-time listener for orders. Fires callback on every change.
 */
export function onOrdersSnapshot(
  callback: (orders: (Order & { id: string })[]) => void,
  maxCount = 50
): Unsubscribe {
  const q = query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(maxCount));
  return onSnapshot(q, (snap) => {
    const orders = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (Order & { id: string })[];
    callback(orders);
  }, (err) => {
    console.error("[realtime] orders listener error:", err);
  });
}

/**
 * Real-time listener for products.
 */
export function onProductsSnapshot(
  callback: (products: (Product & { id: string })[]) => void
): Unsubscribe {
  const q = query(collection(db, "products"));
  return onSnapshot(q, (snap) => {
    const products = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (Product & { id: string })[];
    callback(products);
  }, (err) => {
    console.error("[realtime] products listener error:", err);
  });
}

/**
 * Real-time listener for users.
 */
export function onUsersSnapshot(
  callback: (users: UserProfile[]) => void
): Unsubscribe {
  return onSnapshot(collection(db, "users"), (snap) => {
    const users = snap.docs.map((d) => ({ uid: d.id, ...d.data() })) as UserProfile[];
    callback(users);
  }, (err) => {
    console.error("[realtime] users listener error:", err);
  });
}

/**
 * Real-time listener for audit logs.
 */
export function onAuditSnapshot(
  callback: (logs: (AuditLog & { id: string })[]) => void,
  maxCount = 15
): Unsubscribe {
  const q = query(collection(db, "audit_logs"), orderBy("createdAt", "desc"), limit(maxCount));
  return onSnapshot(q, (snap) => {
    const logs = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (AuditLog & { id: string })[];
    callback(logs);
  }, (err) => {
    console.error("[realtime] audit listener error:", err);
  });
}

/**
 * Real-time listener for admin notifications (unread count).
 */
export function onUnreadNotificationsSnapshot(
  callback: (count: number) => void
): Unsubscribe {
  const q = query(
    collection(db, "admin_notifications"),
    where("read", "==", false)
  );
  return onSnapshot(q, (snap) => {
    callback(snap.size);
  }, (err) => {
    console.error("[realtime] notifications listener error:", err);
  });
}

/**
 * Real-time listener for recent notifications.
 */
export function onNotificationsSnapshot(
  callback: (notifications: (AdminNotification & { id: string })[]) => void,
  maxCount = 20
): Unsubscribe {
  const q = query(
    collection(db, "admin_notifications"),
    orderBy("createdAt", "desc"),
    limit(maxCount)
  );
  return onSnapshot(q, (snap) => {
    const notifications = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (AdminNotification & { id: string })[];
    callback(notifications);
  }, (err) => {
    console.error("[realtime] notifications listener error:", err);
  });
}
