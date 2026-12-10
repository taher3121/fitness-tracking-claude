// Promote (or demote) a platform super admin.
// Usage (from server/):  npm run superadmin -- you@example.com [--demote]
import dns from "node:dns";
import { loadEnv } from "../src/config/env.js";
import { connectDb, closeDb } from "../src/config/db.js";
import { demoteSuperAdmin, promoteToSuperAdmin } from "../src/lib/superadmin.js";

const args = process.argv.slice(2);
const demote = args.includes("--demote");
const email = args.find((a) => !a.startsWith("--"));

if (!email) {
  console.error("Usage: npm run superadmin -- <email> [--demote]");
  process.exit(1);
}

let exitCode = 0;
try {
  const env = loadEnv();
  if (env.DNS_SERVERS) dns.setServers(env.DNS_SERVERS.split(",").map((s) => s.trim()));
  const db = await connectDb(env.MONGODB_URI, env.MONGODB_DB);

  const result = demote ? await demoteSuperAdmin(db, email) : await promoteToSuperAdmin(db, email);
  const what = result.role === "admin" ? "is now a super admin" : "is no longer a super admin";
  console.log(
    result.changed
      ? `${result.email} ${what}.`
      : `${result.email} already had role "${result.role}".`,
  );
  if (result.changed) console.log("They must sign out and in again for it to take effect.");
} catch (err) {
  console.error(`Error: ${err.message}`);
  exitCode = 1;
} finally {
  await closeDb();
}
process.exit(exitCode);
