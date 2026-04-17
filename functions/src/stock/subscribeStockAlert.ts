import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

/**
 * Callable: customer subscribes their email to a back-in-stock alert on a product.
 * Writes to `stock_alerts/{productId}/subscribers/{autoId}`.
 * Anyone can subscribe (signed-in or guest), since signup is low-sensitivity.
 */
export const subscribeStockAlert = onCall(
  { region: "asia-south1" },
  async (req) => {
    const productId = String(req.data?.productId || "");
    const emailRaw = String(req.data?.email || "").trim().toLowerCase();
    if (!productId) throw new HttpsError("invalid-argument", "productId required");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
      throw new HttpsError("invalid-argument", "Valid email required");
    }

    const db = getFirestore();

    // Make sure the product exists
    const productSnap = await db.doc(`products/${productId}`).get();
    if (!productSnap.exists) throw new HttpsError("not-found", "Product not found");

    // Deduplicate
    const dupSnap = await db
      .collection(`stock_alerts/${productId}/subscribers`)
      .where("email", "==", emailRaw)
      .limit(1)
      .get();
    if (!dupSnap.empty) return { ok: true, alreadySubscribed: true };

    await db.collection(`stock_alerts/${productId}/subscribers`).add({
      email: emailRaw,
      userId: req.auth?.uid || null,
      createdAt: FieldValue.serverTimestamp(),
      notified: false,
    });

    return { ok: true, alreadySubscribed: false };
  }
);
