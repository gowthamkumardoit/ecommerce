import { readFileSync } from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const sa = JSON.parse(readFileSync(new URL("../serviceAccountKey.json", import.meta.url), "utf8"));
initializeApp({ credential: cert(sa) });
const db = getFirestore();

const snap = await db.collection("announcements").get();
console.log(`Total announcements: ${snap.size}`);
snap.docs.forEach((d) => {
  const data = d.data();
  console.log(`\n[${d.id}]`);
  console.log("  text:", data.text);
  console.log("  active:", data.active, typeof data.active);
  console.log("  href:", data.href);
  console.log("  startsAt:", data.startsAt);
  console.log("  endsAt:", data.endsAt);
});
process.exit(0);
