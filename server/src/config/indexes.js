import { MODULES } from "../modules/index.js";

/**
 * Creates the indexes each module declares (`indexes` in modules/<name>/index.js).
 * Runs on boot and is idempotent. Domain collections are tenant-scoped, so their
 * indexes should lead with gymId.
 */
export function collectIndexes(modules = MODULES) {
  const byCollection = {};
  for (const mod of modules) {
    for (const [collection, specs] of Object.entries(mod.indexes ?? {})) {
      (byCollection[collection] ??= []).push(...specs);
    }
  }
  return byCollection;
}

export async function ensureIndexes(db, modules = MODULES) {
  for (const [collection, specs] of Object.entries(collectIndexes(modules))) {
    if (specs.length) await db.collection(collection).createIndexes(specs);
  }
}
