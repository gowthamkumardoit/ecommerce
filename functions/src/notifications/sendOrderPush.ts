import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { logger } from "firebase-functions/v2";

const STATUS_MESSAGES: Record<string, { title: string; body: (id: string, data: Record<string, unknown>) => string }> = {
  confirmed: {
    title: "Order Confirmed!",
    body: (id) => `Your order #${id} has been confirmed and is being prepared.`,
  },
  shipped: {
    title: "Order Shipped!",
    body: (id, data) =>
      `Your order #${id} is on its way!${data.courier ? ` Shipped via ${data.courier}.` : ""}`,
  },
  delivered: {
    title: "Order Delivered!",
    body: (id) => `Your order #${id} has been delivered. Enjoy your saree!`,
  },
  cancelled: {
    title: "Order Cancelled",
    body: (id) => `Your order #${id} has been cancelled.`,
  },
  refunded: {
    title: "Refund Processed",
    body: (id) => `A refund for your order #${id} has been processed.`,
  },
};

/**
 * Send push notification to all registered devices of a user when their order status changes.
 */
export async function sendOrderPushNotification(
  orderId: string,
  orderData: Record<string, unknown>,
  newStatus: string
): Promise<void> {
  const userId = orderData.userId as string | undefined;
  if (!userId) {
    logger.info("[sendOrderPush] no userId on order, skipping push");
    return;
  }

  const msgConfig = STATUS_MESSAGES[newStatus];
  if (!msgConfig) {
    logger.info("[sendOrderPush] no push config for status:", newStatus);
    return;
  }

  // Get all FCM tokens for this user
  const db = getFirestore();
  const tokensSnap = await db.collection(`users/${userId}/fcm_tokens`).get();
  if (tokensSnap.empty) {
    logger.info("[sendOrderPush] no FCM tokens for user:", userId);
    return;
  }

  const tokens = tokensSnap.docs.map((d) => d.data().token as string).filter(Boolean);
  if (tokens.length === 0) return;

  const shortId = orderId.slice(0, 8);
  const title = msgConfig.title;
  const body = msgConfig.body(shortId, orderData);

  const messaging = getMessaging();

  try {
    const response = await messaging.sendEachForMulticast({
      tokens,
      notification: { title, body },
      data: {
        orderId,
        status: newStatus,
        clickUrl: "/orders",
        title,
        body,
      },
      webpush: {
        fcmOptions: { link: "/orders" },
        notification: {
          icon: "/favicon.ico",
          badge: "/favicon.ico",
          tag: `order-${orderId}`,
          renotify: true,
        },
      },
    });

    logger.info(
      `[sendOrderPush] sent to ${tokens.length} device(s): ${response.successCount} success, ${response.failureCount} failures`
    );

    // Clean up stale tokens
    response.responses.forEach((resp, i) => {
      if (
        resp.error &&
        (resp.error.code === "messaging/registration-token-not-registered" ||
          resp.error.code === "messaging/invalid-registration-token")
      ) {
        const staleToken = tokens[i];
        // Find and delete the doc with this token
        const matchingDoc = tokensSnap.docs.find((d) => d.data().token === staleToken);
        if (matchingDoc) {
          matchingDoc.ref.delete().catch(() => {});
          logger.info("[sendOrderPush] pruned stale token for user:", userId);
        }
      }
    });
  } catch (err) {
    logger.error("[sendOrderPush] multicast send failed:", err);
  }
}
