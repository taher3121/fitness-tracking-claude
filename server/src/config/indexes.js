/**
 * Creates the indexes for domain collections. Runs on boot and is idempotent.
 * Every domain collection is tenant-scoped, so each index leads with gymId.
 * Feature modules add their entries here as they are built.
 */
const INDEXES = {
  // memberProfiles: [{ key: { gymId: 1, name: 1 } }],
};

export async function ensureIndexes(db) {
  for (const [collection, specs] of Object.entries(INDEXES)) {
    if (specs.length) await db.collection(collection).createIndexes(specs);
  }
}
