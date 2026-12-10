/**
 * Starts the API on a throwaway in-memory MongoDB replica set (no Atlas needed).
 * For manual testing, parallel sessions and e2e. Data is lost on exit.
 * Usage: node scripts/dev-memory.js [port]   (or PORT=4101 npm run dev:memory -w server)
 * If the web app is not on http://localhost:3000, set CLIENT_URL to its origin, e.g.
 *   CLIENT_URL=http://localhost:3107 node scripts/dev-memory.js 4107
 * otherwise Better Auth rejects requests from it (403, untrusted origin).
 * Emails (invites, verification, reset links) are printed to the console.
 */
import { spawn } from "node:child_process";
import { MongoMemoryReplSet } from "mongodb-memory-server";

const port = process.argv[2] ?? process.env.PORT ?? "4000";
const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });

const child = spawn(process.execPath, ["--watch", "src/server.js"], {
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "development",
    PORT: port,
    MONGODB_URI: replSet.getUri(),
    MONGODB_DB: "fitness_saas_memory",
    DNS_SERVERS: "",
    CLIENT_URL: process.env.CLIENT_URL ?? "http://localhost:3000",
    BETTER_AUTH_URL: process.env.CLIENT_URL ?? "http://localhost:3000",
    BETTER_AUTH_SECRET:
      process.env.BETTER_AUTH_SECRET ?? "dev-memory-secret-dev-memory-secret-0000",
  },
});

const stop = async () => {
  child.kill();
  await replSet.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
child.on("exit", async (code) => {
  await replSet.stop();
  process.exit(code ?? 0);
});
