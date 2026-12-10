import { MongoMemoryServer } from "mongodb-memory-server";

// Starts one in-memory MongoDB for the whole test run.
// Tests read the URI from process.env.MONGODB_URI and use their own database name.
export default async function setup({ provide }) {
  const mongod = await MongoMemoryServer.create();
  provide("mongoUri", mongod.getUri());
  return async () => {
    await mongod.stop();
  };
}
