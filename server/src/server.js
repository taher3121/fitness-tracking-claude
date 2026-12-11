import dns from "node:dns";
import { loadEnv } from "./config/env.js";
import { connectDb, closeDb, getClient } from "./config/db.js";
import { ensureIndexes } from "./config/indexes.js";
import { createAuth } from "./auth/auth.js";
import { createMailer } from "./lib/email.js";
import { createApp } from "./app.js";
import { startJobs } from "./jobs/index.js";

const env = loadEnv();
if (env.DNS_SERVERS) dns.setServers(env.DNS_SERVERS.split(",").map((s) => s.trim()));
const db = await connectDb(env.MONGODB_URI, env.MONGODB_DB);
await ensureIndexes(db);

const auth = createAuth({ env, db, client: getClient(), sendEmail: createMailer(env) });
const app = createApp({ env, db, auth });
const server = app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});
const jobs = startJobs({ db, env });

async function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  jobs.stop();
  server.close(async () => {
    await closeDb();
    process.exit(0);
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
