import { onDocumentUpdated } from "firebase-functions/v2/firestore";
import { getFirestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";
import { bodyToHtml, formatINR, loadTemplate, renderTemplate, sendMail, storefrontUrl } from "./sendMail";
import { sendOrderPushNotification } from "../notifications/sendOrderPush";

export const onOrderUpdated = onDocumentUpdated(
  { document: "orders/{orderId}", region: "asia-south1" },
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();
    if (!before || !after) return;

    const orderId = event.params.orderId;
    const statusChanged = before.status !== after.status;
    if (!statusChanged) return;

    // Send push notification for ALL status changes (fire-and-forget)
    sendOrderPushNotification(orderId, after, after.status).catch((err) =>
      logger.warn("[onOrderUpdated] push notification failed:", err)
    );

    let templateType: string | null = null;
    if (after.status === "shipped") templateType = "order_shipped";
    else if (after.status === "delivered") templateType = "order_delivered";
    if (!templateType) return;

    // Resolve email
    let email: string | undefined = after.guestEmail || after.email;
    if (!email && after.userId) {
      try {
        const uSnap = await getFirestore().doc(`users/${after.userId}`).get();
        email = uSnap.data()?.email;
      } catch (err) {
        logger.warn("[onOrderUpdated] user profile lookup failed", err);
      }
    }
    if (!email) return;

    const tpl = await loadTemplate(templateType);
    const tokens = {
      customer_name: after.shippingAddress?.name || "there",
      order_id: orderId.slice(0, 8),
      total: formatINR(after.total || 0),
      courier: after.courier || "our courier partner",
      tracking_url: after.trackingUrl || storefrontUrl("/orders"),
      order_url: storefrontUrl("/orders"),
    };

    const subject = renderTemplate(tpl.subject, tokens);
    const rendered = renderTemplate(tpl.body, tokens);

    await sendMail({
      to: email,
      subject,
      html: bodyToHtml(rendered),
      text: rendered,
      type: templateType,
      meta: { orderId, userId: after.userId || null },
    });
  }
);
