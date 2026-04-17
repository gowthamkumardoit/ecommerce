import { readFileSync } from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

const email = process.argv[2];
if (!email) {
  console.error("Usage: node scripts/set-admin.mjs <email>");
  process.exit(1);
}

const serviceAccount = JSON.parse(readFileSync(new URL("../serviceAccountKey.json", import.meta.url), "utf8"));
initializeApp({ credential: cert(serviceAccount) });

const auth = getAuth();
const db = getFirestore();

try {
  const userRecord = await auth.getUserByEmail(email);
  console.log(`Found Auth user: ${userRecord.uid} (${userRecord.email})`);

  const userRef = db.collection("users").doc(userRecord.uid);
  const snap = await userRef.get();

  if (snap.exists) {
    await userRef.update({ role: "admin" });
    console.log(`Updated existing Firestore profile — role set to "admin".`);
  } else {
    await userRef.set({
      uid: userRecord.uid,
      email: userRecord.email || email,
      displayName: userRecord.displayName || "",
      phone: userRecord.phoneNumber || "",
      photoURL: userRecord.photoURL || "",
      addresses: [],
      wishlist: [],
      role: "admin",
      createdAt: FieldValue.serverTimestamp(),
    });
    console.log(`Created Firestore profile with role "admin".`);
  }

  await auth.setCustomUserClaims(userRecord.uid, { admin: true });
  console.log(`Custom claim { admin: true } set on Auth user.`);

  console.log("\n✅ Done. Sign out and sign back in to refresh the ID token.");
} catch (err) {
  console.error("❌ Failed:", err.message || err);
  process.exit(1);
}
