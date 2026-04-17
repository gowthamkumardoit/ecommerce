import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { logger } from "firebase-functions/v2";
import { algolia, buildRecord, isAlgoliaConfigured, PRODUCTS_INDEX } from "./algolia";

/** Mirror Firestore product writes into the Algolia index. */
export const onProductIndexed = onDocumentWritten(
  { document: "products/{productId}", region: "asia-south1" },
  async (event) => {
    if (!isAlgoliaConfigured()) return;
    const client = algolia();
    if (!client) return;

    const { productId } = event.params;
    const after = event.data?.after?.data();
    const before = event.data?.before?.data();

    try {
      // Deleted
      if (!after && before) {
        await client.deleteObject({ indexName: PRODUCTS_INDEX, objectID: productId });
        logger.info("[algolia] deleted", productId);
        return;
      }

      // Created or updated
      if (after) {
        const record = buildRecord(productId, after);
        await client.saveObject({ indexName: PRODUCTS_INDEX, body: record });
        logger.info("[algolia] upserted", productId);
      }
    } catch (err) {
      logger.error("[algolia] sync failed for", productId, err);
    }
  }
);
