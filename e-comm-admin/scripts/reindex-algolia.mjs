/**
 * One-shot Algolia reindex. Run locally when you don't want to wait for
 * Cloud Functions to deploy. Uses the admin SDK + admin Algolia key.
 *
 *   cd e-comm-admin
 *   node scripts/reindex-algolia.mjs
 *
 * Credentials:
 *   - Reads the Firebase service account from ../serviceAccountKey.json
 *   - Reads Algolia keys from ../functions/.env (ALGOLIA_APP_ID, ALGOLIA_ADMIN_KEY, ALGOLIA_PRODUCTS_INDEX)
 *     Falls back to env vars if the .env file isn't present.
 */

import { readFileSync, existsSync } from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { algoliasearch } from "algoliasearch";

// ---- Load env from functions/.env ----
const envPath = new URL("../../functions/.env", import.meta.url);
if (existsSync(envPath)) {
  const raw = readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
  }
}

const APP_ID = process.env.ALGOLIA_APP_ID;
const ADMIN_KEY = process.env.ALGOLIA_ADMIN_KEY;
const INDEX = process.env.ALGOLIA_PRODUCTS_INDEX || "products";

if (!APP_ID || !ADMIN_KEY) {
  console.error("✗ Missing ALGOLIA_APP_ID / ALGOLIA_ADMIN_KEY. Set them in functions/.env or your shell env.");
  process.exit(1);
}

// ---- Firebase admin ----
const sa = JSON.parse(readFileSync(new URL("../serviceAccountKey.json", import.meta.url), "utf8"));
initializeApp({ credential: cert(sa) });
const db = getFirestore();

// ---- Algolia ----
const client = algoliasearch(APP_ID, ADMIN_KEY);

const INDEX_SETTINGS = {
  searchableAttributes: [
    "unordered(name)",
    "unordered(fabric)",
    "unordered(tags)",
    "unordered(category,subcategory,occasion)",
    "unordered(color)",
    "unordered(description)",
  ],
  attributesForFaceting: [
    "searchable(category)",
    "searchable(fabric)",
    "searchable(color)",
    "searchable(occasion)",
    "searchable(tags)",
    "filterOnly(stock)",
  ],
  customRanking: ["desc(featured)", "desc(bestseller)", "desc(views)", "desc(createdAtMs)"],
  attributesToHighlight: ["name", "fabric", "description"],
  attributesToSnippet: ["description:20"],
  ranking: ["typo", "geo", "words", "filters", "proximity", "attribute", "exact", "custom"],
};

function buildRecord(id, p) {
  let createdAtMs;
  if (p.createdAt && typeof p.createdAt.toDate === "function") {
    createdAtMs = p.createdAt.toDate().getTime();
  }
  const images = Array.isArray(p.images) ? p.images : [];
  const r = {
    objectID: id,
    name: String(p.name || ""),
    slug: String(p.slug || id),
    description: typeof p.description === "string" ? p.description.slice(0, 800) : undefined,
    category: p.category,
    subcategory: p.subcategory,
    fabric: p.fabric,
    color: Array.isArray(p.color) ? p.color : undefined,
    sizes: Array.isArray(p.sizes) ? p.sizes : undefined,
    tags: Array.isArray(p.tags) ? p.tags : undefined,
    occasion: Array.isArray(p.occasion) ? p.occasion : undefined,
    price: Number(p.price || 0),
    compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : undefined,
    stock: Number(p.stock || 0),
    image: images[0],
    featured: !!p.featured,
    bestseller: !!p.bestseller,
    views: typeof p.views === "number" ? p.views : undefined,
    createdAtMs,
  };
  for (const k of Object.keys(r)) if (r[k] === undefined) delete r[k];
  return r;
}

// ---- Run ----
console.log(`→ App:    ${APP_ID}`);
console.log(`→ Index:  ${INDEX}`);

console.log("→ Applying index settings…");
await client.setSettings({ indexName: INDEX, indexSettings: INDEX_SETTINGS });

console.log("→ Fetching products from Firestore…");
const snap = await db.collection("products").get();
const records = snap.docs.map((d) => buildRecord(d.id, d.data()));
console.log(`  ${records.length} products`);

if (records.length === 0) {
  console.log("\n⚠ No products in Firestore. Nothing to index.");
  process.exit(0);
}

console.log("→ Pushing to Algolia…");
const CHUNK = 500;
for (let i = 0; i < records.length; i += CHUNK) {
  await client.saveObjects({ indexName: INDEX, objects: records.slice(i, i + CHUNK) });
  console.log(`  pushed ${Math.min(i + CHUNK, records.length)} / ${records.length}`);
}

console.log("\n✅ Done. Try searching now at /search or press ⌘K in the storefront.");
process.exit(0);
