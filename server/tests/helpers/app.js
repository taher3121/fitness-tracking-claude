import { inject } from "vitest";
import { randomUUID } from "node:crypto";
import { loadEnv } from "../../src/config/env.js";
import { connectDb, closeDb } from "../../src/config/db.js";
import { ensureIndexes } from "../../src/config/indexes.js";
import { createApp } from "../../src/app.js";

/** Builds an app wired to a fresh, isolated test database. */
export async function setupTestApp() {
  const env = loadEnv({
    NODE_ENV: "test",
    MONGODB_URI: inject("mongoUri"),
    MONGODB_DB: `test_${randomUUID().slice(0, 8)}`,
  });
  const db = await connectDb(env.MONGODB_URI, env.MONGODB_DB);
  await ensureIndexes(db);
  const app = createApp({ env, db });

  return {
    app,
    db,
    env,
    async teardown() {
      await db.dropDatabase();
      await closeDb();
    },
  };
}
