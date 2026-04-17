import { readFileSync } from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const sa = JSON.parse(readFileSync(new URL("../serviceAccountKey.json", import.meta.url), "utf8"));
initializeApp({ credential: cert(sa) });
const db = getFirestore();

const metadata = {
  fabrics: [
    "Pure Silk",
    "Banarasi Silk",
    "Mysore Silk",
    "Tussar Silk",
    "Pure Banarasi Silk",
    "Cotton Silk",
    "Chanderi Silk",
    "Georgette",
    "Chiffon",
    "Crepe",
    "Cotton",
    "Linen",
  ],
  tags: [
    "premium",
    "bestseller",
    "new",
    "wedding",
    "bridal",
    "traditional",
    "handcrafted",
    "artisan",
    "office-wear",
    "party-wear",
    "accessories",
  ],
  occasions: [
    "Wedding",
    "Bridal",
    "Festival",
    "Reception",
    "Party",
    "Cocktail",
    "Temple",
    "Office",
    "Casual",
    "Day Event",
    "Formal",
    "Art Event",
  ],
};

const clean = (arr) =>
  Array.from(new Set(arr.map((v) => v.trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b));

for (const [type, values] of Object.entries(metadata)) {
  const v = clean(values);
  await db.collection("metadata").doc(type).set({ values: v });
  console.log(`✓ metadata/${type}: ${v.length} values`);
}

console.log("\n✅ Master data seeded.");
process.exit(0);
