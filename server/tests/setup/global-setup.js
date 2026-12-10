import { MongoMemoryReplSet } from "mongodb-memory-server";

// One in-memory MongoDB replica set for the whole run. A replica set (not a standalone
// server) so Better Auth's transactions work the same way they do on Atlas.
// Each test file uses its own database name.
export default async function setup({ provide }) {
  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  provide("mongoUri", replSet.getUri());
  return async () => {
    await replSet.stop();
  };
}
