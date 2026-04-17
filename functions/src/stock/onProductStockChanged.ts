import { onDocumentUpdated } from "firebase-functions/v2/firestore";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";
import { bodyToHtml, loadTemplate, renderTemplate, sendMail, storefrontUrl } from "../email/sendMail";

/** When a product's stock transitions from 0 → positive, email all pending subscribers. */
export const onProductStockChanged = onDocumentUpdated(
  { document: "products/{productId}", region: "asia-south1" },
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();
    if (!before || !after) return;

    const prevStock = Number(before.stock || 0);
    const nextStock = Number(after.stock || 0);
    if (!(prevStock <= 0 && nextStock > 0)) return;

    const productId = event.params.productId;
    const db = getFirestore();
    const subsRef = db.collection(`stock_alerts/${productId}/subscribers`);
    const pending = await subsRef.where("notified", "==", false).get();
    if (pending.empty) return;

    const tpl = await loadTemplate("back_in_stock");
    const productUrl = storefrontUrl(`/product/${after.slug || productId}`);

    for (const d of pending.docs) {
      const { email } = d.data();
      if (!email) continue;

      const tokens = {
        product_name: after.name || "The product",
        product_url: productUrl,
      };
      const subject = renderTemplate(tpl.subject, tokens);
      const body = renderTemplate(tpl.body, tokens);

      try {
        await sendMail({
          to: email,
          subject,
          html: bodyToHtml(body),
          text: body,
          type: "back_in_stock",
          meta: { productId, productSlug: after.slug || null },
        });
        await d.ref.update({ notified: true, notifiedAt: FieldValue.serverTimestamp() });
      } catch (err) {
        logger.error("[onProductStockChanged] failed for", email, err);
      }
    }
  }
);
