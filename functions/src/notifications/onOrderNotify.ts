import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";

/**
 * When a new order is created, push an admin notification.
 * This is a safety net — the storefront also creates the notification client-side,
 * but this ensures it happens even if the client call fails.
 */
export const onOrderNotify = onDocumentCreated(
  { document: "orders/{orderId}", region: "asia-south1" },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const order = snap.data();
    const orderId = event.params.orderId;

    const db = getFirestore();

    // Check if a notification was already created for this order (client-side)
    // to avoid duplicates. Check by a simple time window.
    try {
      const recent = await db
        .collection("admin_notifications")
        .where("type", "==", "new_order")
        .where("href", "==", `/orders/${orderId}`)
        .limit(1)
        .get();

      if (!recent.empty) {
        logger.info("[onOrderNotify] notification already exists for order", orderId);
        return;
      }
    } catch {
      // Proceed anyway
    }

    const customerName = order.shippingAddress?.name || "A customer";
    const itemCount = (order.items || []).length;
    const total = order.total || 0;
    const paymentMethod = order.paymentMethod || "razorpay";
    const paymentLabel = paymentMethod === "cod" ? " (COD)" : "";

    try {
      await db.collection("admin_notifications").add({
        type: "new_order",
        title: "New order received",
        message: `${customerName} placed an order for ${itemCount} item${itemCount !== 1 ? "s" : ""} — ₹${total.toLocaleString("en-IN")}${paymentLabel}`,
        href: `/orders/${orderId}`,
        read: false,
        createdAt: FieldValue.serverTimestamp(),
      });
      logger.info("[onOrderNotify] notification created for order", orderId);
    } catch (err) {
      logger.error("[onOrderNotify] failed to create notification", err);
    }
  }
);
