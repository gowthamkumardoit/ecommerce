import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import { bodyToHtml, loadTemplate, renderTemplate, sendMail, storefrontUrl } from "./sendMail";

/** Callable: admin sends an abandoned-cart email for a given cart doc. */
export const sendAbandonedCartEmail = onCall(
  { region: "asia-south1" },
  async (req) => {
    // Verify caller is an admin
    const uid = req.auth?.uid;
    if (!uid) throw new HttpsError("unauthenticated", "Sign in required");

    const userSnap = await getFirestore().doc(`users/${uid}`).get();
    const role = userSnap.data()?.role;
    const isAdminClaim = req.auth?.token.admin === true;
    if (!isAdminClaim && role !== "admin") {
      throw new HttpsError("permission-denied", "Admin role required");
    }

    const cartUserId = String(req.data?.cartUserId || "");
    if (!cartUserId) throw new HttpsError("invalid-argument", "cartUserId required");

    const cartSnap = await getFirestore().doc(`carts/${cartUserId}`).get();
    if (!cartSnap.exists) throw new HttpsError("not-found", "Cart not found");
    const cart = cartSnap.data() || {};
    const email = cart.email;
    if (!email) throw new HttpsError("failed-precondition", "Cart has no email on file");

    const tpl = await loadTemplate("abandoned_cart");
    const tokens = {
      customer_name: cart.displayName || "there",
      items: (cart.items || [])
        .map((i: { name: string; quantity: number }) => `• ${i.name} × ${i.quantity}`)
        .join("\n"),
      cart_url: storefrontUrl("/cart"),
    };
    const subject = renderTemplate(tpl.subject, tokens);
    const body = renderTemplate(tpl.body, tokens);

    const result = await sendMail({
      to: email,
      subject,
      html: bodyToHtml(body),
      text: body,
      type: "abandoned_cart",
      meta: { cartUserId },
    });
    return result;
  }
);
