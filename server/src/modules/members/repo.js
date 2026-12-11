import { ObjectId } from "mongodb";
import { escapeRegex } from "../../lib/ids.js";

export const COLLECTION = "memberProfiles";

// Case-insensitive name ordering. The list index uses the same collation so sorts can use it.
export const NAME_COLLATION = { locale: "en", strength: 2 };

/** Shapes a stored profile for API responses (ids as hex strings). */
export function toMemberDto(doc) {
  return {
    id: doc._id.toHexString(),
    name: doc.name,
    phone: doc.phone ?? null,
    email: doc.email ?? null,
    dob: doc.dob ?? null,
    gender: doc.gender ?? null,
    emergencyContact: doc.emergencyContact ?? null,
    photoUrl: doc.photoUrl ?? null,
    assignedTrainerId: doc.assignedTrainerId?.toHexString() ?? null,
    status: doc.status,
    joinedAt: doc.joinedAt,
    notes: doc.notes ?? null,
    userId: doc.userId?.toHexString() ?? null,
    archivedAt: doc.archivedAt ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/** Member profiles. Every method takes the gym id first and filters by it. */
export function createMemberRepo(db) {
  const col = db.collection(COLLECTION);

  return {
    async list(gymId, { q, status, trainerId, page, limit }) {
      const filter = { gymId, status: status ?? { $ne: "archived" } };
      if (trainerId) filter.assignedTrainerId = new ObjectId(trainerId);
      if (q) {
        const rx = new RegExp(escapeRegex(q), "i");
        filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
      }
      const [items, total] = await Promise.all([
        col
          .find(filter, { collation: NAME_COLLATION })
          .sort({ name: 1, _id: 1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .toArray(),
        col.countDocuments(filter, { collation: NAME_COLLATION }),
      ]);
      return { items, total };
    },

    findById(gymId, id) {
      return col.findOne({ _id: id, gymId });
    },

    async create(gymId, data, actorId, now = new Date()) {
      const doc = {
        gymId,
        name: data.name,
        phone: data.phone ?? null,
        email: data.email ?? null,
        dob: data.dob ?? null,
        gender: data.gender ?? null,
        emergencyContact: data.emergencyContact ?? null,
        photoUrl: data.photoUrl ?? null,
        assignedTrainerId: data.assignedTrainerId ? new ObjectId(data.assignedTrainerId) : null,
        status: data.status ?? "active",
        joinedAt: data.joinedAt ?? now,
        notes: data.notes ?? null,
        userId: null,
        archivedAt: null,
        createdBy: actorId,
        createdAt: now,
        updatedAt: now,
      };
      const { insertedId } = await col.insertOne(doc);
      return { _id: insertedId, ...doc };
    },

    update(gymId, id, data, now = new Date()) {
      const set = { ...data, updatedAt: now };
      if ("assignedTrainerId" in data) {
        set.assignedTrainerId = data.assignedTrainerId
          ? new ObjectId(data.assignedTrainerId)
          : null;
      }
      return col.findOneAndUpdate(
        { _id: id, gymId, status: { $ne: "archived" } },
        { $set: set },
        { returnDocument: "after" },
      );
    },

    archive(gymId, id, now = new Date()) {
      return col.findOneAndUpdate(
        { _id: id, gymId },
        { $set: { status: "archived", archivedAt: now, updatedAt: now } },
        { returnDocument: "after" },
      );
    },

    restore(gymId, id, now = new Date()) {
      return col.findOneAndUpdate(
        { _id: id, gymId, status: "archived" },
        { $set: { status: "active", archivedAt: null, updatedAt: now } },
        { returnDocument: "after" },
      );
    },
  };
}
