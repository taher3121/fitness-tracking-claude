export const COLLECTION = "membershipPlans";
export const NAME_COLLATION = { locale: "en", strength: 2 };

export function toPlanDto(doc) {
  return {
    id: doc._id.toHexString(),
    name: doc.name,
    description: doc.description ?? null,
    durationDays: doc.durationDays,
    price: doc.price,
    classCredits: doc.classCredits ?? null,
    active: doc.active,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/** Membership plans. Every method takes the gym id first and filters by it. Never deleted. */
export function createPlanRepo(db) {
  const col = db.collection(COLLECTION);

  return {
    list(gymId, { active } = {}) {
      const filter = { gymId };
      if (active !== undefined) filter.active = active;
      return col
        .find(filter, { collation: NAME_COLLATION })
        .sort({ active: -1, name: 1, _id: 1 })
        .toArray();
    },

    findById(gymId, id) {
      return col.findOne({ _id: id, gymId });
    },

    async create(gymId, data, actorId, now = new Date()) {
      const doc = {
        gymId,
        name: data.name,
        description: data.description ?? null,
        durationDays: data.durationDays,
        price: data.price,
        classCredits: data.classCredits ?? null,
        active: data.active ?? true,
        createdBy: actorId,
        createdAt: now,
        updatedAt: now,
      };
      const { insertedId } = await col.insertOne(doc);
      return { _id: insertedId, ...doc };
    },

    update(gymId, id, data, now = new Date()) {
      return col.findOneAndUpdate(
        { _id: id, gymId },
        { $set: { ...data, updatedAt: now } },
        { returnDocument: "after" },
      );
    },
  };
}
