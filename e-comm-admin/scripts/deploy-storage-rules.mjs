import { readFileSync } from "node:fs";
import { GoogleAuth } from "google-auth-library";

const sa = JSON.parse(readFileSync(new URL("../serviceAccountKey.json", import.meta.url), "utf8"));
const projectId = sa.project_id;
const bucket = sa.project_id + ".firebasestorage.app";

const rulesSource = readFileSync(new URL("../storage.rules", import.meta.url), "utf8");

const auth = new GoogleAuth({
  credentials: { client_email: sa.client_email, private_key: sa.private_key },
  scopes: [
    "https://www.googleapis.com/auth/firebase",
    "https://www.googleapis.com/auth/cloud-platform",
  ],
});
const client = await auth.getClient();

async function call(method, url, body) {
  const res = await client.request({ method, url, data: body });
  return res.data;
}

console.log(`→ Project: ${projectId}`);
console.log(`→ Bucket:  ${bucket}`);

console.log("→ Creating ruleset…");
const ruleset = await call(
  "POST",
  `https://firebaserules.googleapis.com/v1/projects/${projectId}/rulesets`,
  { source: { files: [{ name: "storage.rules", content: rulesSource }] } }
);
console.log(`  ruleset: ${ruleset.name}`);

const releaseName = `projects/${projectId}/releases/firebase.storage/${bucket}`;
console.log(`→ Updating release ${releaseName}…`);
try {
  await call("PATCH", `https://firebaserules.googleapis.com/v1/${releaseName}`, {
    release: { name: releaseName, rulesetName: ruleset.name },
  });
  console.log("  ✅ Release updated.");
} catch (err) {
  if (err.response?.status === 404) {
    console.log("  Release not found, creating…");
    await call(
      "POST",
      `https://firebaserules.googleapis.com/v1/projects/${projectId}/releases`,
      { name: releaseName, rulesetName: ruleset.name }
    );
    console.log("  ✅ Release created.");
  } else {
    throw err;
  }
}

console.log("\n✅ Storage rules deployed.");
