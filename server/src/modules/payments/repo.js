import { ObjectId } from "mongodb";

export const COLLECTION = "payments";

export function toPaymentDto(doc) {
  return {
    id: doc._id.toHexString(),
    receiptNo: doc.receiptNo,
    memberId: doc.memberId.toHexString(),
    membershipId: doc.membershipId?.toHexString() ?? null,
    amount: doc.amount,
    method: doc.method,
    paidAt: doc.paidAt,
    reference: doc.reference ?? null,
    notes: doc.notes ?? null,
    receivedBy: doc.receivedBy.toHexString(),
    createdAt: doc.createdAt,
  };
}

/** Payments. Every method filters by gym id. Payments are never edited or deleted. */
export function createPaymentRepo(db) {
  const col = db.collection(COLLECTION);

  return {
    async insert(doc) {
      const { insertedId } = await col.insertOne(doc);
      return { _id: insertedId, ...doc };
    },

    findById(gymId, id) {
      return col.findOne({ _id: id, gymId });
    },

    /** Filtered, paginated list (newest first) plus the total amount of all matches. */
    async list(gymId, { memberId, method, paidFrom, paidBefore, page, limit }) {
      const filter = { gymId };
      if (memberId) filter.memberId = new ObjectId(memberId);
      if (method) filter.method = method;
      if (paidFrom || paidBefore) {
        filter.paidAt = {};
        if (paidFrom) filter.paidAt.$gte = paidFrom;
        if (paidBefore) filter.paidAt.$lt = paidBefore;
      }
      const [items, [totals]] = await Promise.all([
        col
          .find(filter)
          .sort({ paidAt: -1, _id: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .toArray(),
        col
          .aggregate([
            { $match: filter },
            { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: "$amount" } } },
          ])
          .toArray(),
      ]);
      return { items, total: totals?.count ?? 0, totalAmount: totals?.amount ?? 0 };
    },

    /** Sum paid per membership id (hex) for one member. */
    async paidByMembership(gymId, memberId) {
      const rows = await col
        .aggregate([
          { $match: { gymId, memberId, membershipId: { $type: "objectId" } } },
          { $group: { _id: "$membershipId", paid: { $sum: "$amount" } } },
        ])
        .toArray();
      return new Map(rows.map((r) => [r._id.toHexString(), r.paid]));
    },

    async paidForMembership(gymId, membershipId) {
      const [row] = await col
        .aggregate([
          { $match: { gymId, membershipId } },
          { $group: { _id: null, paid: { $sum: "$amount" } } },
        ])
        .toArray();
      return row?.paid ?? 0;
    },
  };
}
