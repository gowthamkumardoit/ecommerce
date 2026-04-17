import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";
import { algolia, buildRecord, INDEX_SETTINGS, isAlgoliaConfigured, PRODUCTS_INDEX } from "./algolia";

/**
 * Callable: admin-only. Wipes the Algolia index and rebuilds it from Firestore products.
 * Also applies the canonical index settings.
 */
export const reindexProducts = onCall(
  { region: "asia-south1", timeoutSeconds: 300 },
  async (req) => {
    const uid = req.auth?.uid;
    if (!uid) throw new HttpsError("unauthenticated", "Sign in required");
    const userDoc = await getFirestore().doc(`users/${uid}`).get();
    const role = userDoc.data()?.role;
    const isAdmin = req.auth?.token.admin === true || role === "admin";
    if (!isAdmin) throw new HttpsError("permission-denied", "Admin only");

    if (!isAlgoliaConfigured()) {
      throw new HttpsError(
        "failed-precondition",
        "Algolia not configured. Set ALGOLIA_APP_ID and ALGOLIA_ADMIN_KEY in functions/.env."
      );
    }

    const client = algolia();
    if (!client) throw new HttpsError("internal", "Client not initialised");

    logger.info("[algolia] reindex started");

    // Apply settings first (idempotent)
    await client.setSettings({ indexName: PRODUCTS_INDEX, indexSettings: INDEX_SETTINGS });

    // Build records from Firestore
    const snap = await getFirestore().collection("products").get();
    const records = snap.docs.map((d) => buildRecord(d.id, d.data()));

    // Chunked save
    const CHUNK = 500;
    for (let i = 0; i < records.length; i += CHUNK) {
      await client.saveObjects({
        indexName: PRODUCTS_INDEX,
        objects: records.slice(i, i + CHUNK) as unknown as Record<string, unknown>[],
      });
    }

    logger.info(`[algolia] reindex complete: ${records.length} products`);
    return { indexed: records.length, index: PRODUCTS_INDEX };
  }
);
