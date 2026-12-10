import { loadEnv } from "./config/env.js";
import { connectDb, closeDb } from "./config/db.js";
import { ensureIndexes } from "./config/indexes.js";
import { createApp } from "./app.js";

const env = loadEnv();
const db = await connectDb(env.MONGODB_URI, env.MONGODB_DB);
await ensureIndexes(db);

const app = createApp({ env, db });
const server = app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});

async function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await closeDb();
    process.exit(0);
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
