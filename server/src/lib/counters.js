import { isDuplicateKey } from "./mongo.js";

export const COUNTERS = "counters";

/**
 * Atomically takes the next number of a per-gym sequence (1, 2, 3...). One document per
 * { gymId, name }; `init` fields are stored when the sequence is first used.
 * Safe under concurrency: $inc on a single document is atomic, and the unique index on
 * { gymId, name } stops two first-time upserts creating two counters.
 */
export async function nextSequence(db, gymId, name, init = {}) {
  const col = db.collection(COUNTERS);
  const take = () =>
    col.findOneAndUpdate(
      { gymId, name },
      { $inc: { seq: 1 }, $setOnInsert: init },
      { upsert: true, returnDocument: "after" },
    );
  try {
    return await take();
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    return take(); // lost the first-insert race: the counter exists now
  }
}
