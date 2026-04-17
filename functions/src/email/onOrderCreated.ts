import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { getFirestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";
import { bodyToHtml, formatINR, loadTemplate, renderTemplate, sendMail, storefrontUrl } from "./sendMail";

export const onOrderCreated = onDocumentCreated(
  { document: "orders/{orderId}", region: "asia-south1" },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const order = snap.data();
    const orderId = event.params.orderId;

    // Resolve recipient email: stored on order (guest) or from user profile
    let email: string | undefined = order.guestEmail || order.email;
    if (!email && order.userId) {
      try {
        const uSnap = await getFirestore().doc(`users/${order.userId}`).get();
        email = uSnap.data()?.email;
      } catch (err) {
        logger.warn("[onOrderCreated] user profile lookup failed", err);
      }
    }
    if (!email) {
      logger.warn("[onOrderCreated] no recipient email for order", orderId);
      return;
    }

    const tpl = await loadTemplate("order_placed");
    const tokens = {
      customer_name: order.shippingAddress?.name || "there",
      order_id: orderId.slice(0, 8),
      total: formatINR(order.total || 0),
      items: (order.items || []).map((i: { name: string; quantity: number }) => `• ${i.name} × ${i.quantity}`).join("\n"),
      order_url: storefrontUrl("/orders"),
    };

    const subject = renderTemplate(tpl.subject, tokens);
    const rendered = renderTemplate(tpl.body, tokens);

    await sendMail({
      to: email,
      subject,
      html: bodyToHtml(rendered),
      text: rendered,
      type: "order_placed",
      meta: { orderId, userId: order.userId || null },
    });
  }
);
