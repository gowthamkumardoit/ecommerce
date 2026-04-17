import { readFileSync } from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const sa = JSON.parse(readFileSync(new URL("../serviceAccountKey.json", import.meta.url), "utf8"));
initializeApp({ credential: cert(sa) });
const db = getFirestore();

// 1. List recent inventory_logs
console.log("=== Recent inventory_logs (last 10) ===");
const logsSnap = await db.collection("inventory_logs").orderBy("createdAt", "desc").limit(10).get();
if (logsSnap.empty) {
  console.log("  (none)");
} else {
  logsSnap.docs.forEach((d) => {
    const x = d.data();
    console.log(`  ${x.createdAt?.toDate?.()?.toISOString() || "?"} | ${x.productName} | ${x.change > 0 ? "+" : ""}${x.change} | ${x.reason} | actor: ${x.actorId?.slice(0, 12)}`);
  });
}

// 2. List products with current stock
console.log("\n=== Current product stock ===");
const productsSnap = await db.collection("products").get();
productsSnap.docs.forEach((d) => {
  const x = d.data();
  console.log(`  ${d.id} | ${x.name} | stock=${x.stock ?? "?"}`);
});

// 3. List recent orders
console.log("\n=== Recent orders (last 5) ===");
const ordersSnap = await db.collection("orders").orderBy("createdAt", "desc").limit(5).get();
if (ordersSnap.empty) {
  console.log("  (none)");
} else {
  ordersSnap.docs.forEach((d) => {
    const x = d.data();
    console.log(`  Order ${d.id.slice(0, 10)} | ${x.createdAt?.toDate?.()?.toISOString() || "?"} | items=${x.items?.length} | status=${x.status} | payment=${x.paymentStatus}`);
    (x.items || []).forEach((it) => {
      console.log(`    - ${it.productId} × ${it.quantity}`);
    });
  });
}

process.exit(0);
