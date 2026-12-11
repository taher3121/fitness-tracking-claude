import { formatDay } from "../../lib/dates.js";
import { statusOn } from "./service.js";

export const COLLECTION = "memberships";

const dayOrNull = (d) => (d ? formatDay(d) : null);

/** API shape. Dates are "YYYY-MM-DD" strings; status is computed for `today`. */
export function toMembershipDto(doc, today) {
  return {
    id: doc._id.toHexString(),
    memberId: doc.memberId.toHexString(),
    planId: doc.planId.toHexString(),
    planName: doc.planName,
    durationDays: doc.durationDays,
    classCredits: doc.classCredits ?? null,
    amount: doc.amount,
    startDate: formatDay(doc.startDate),
    endDate: formatDay(doc.endDate),
    status: statusOn(doc, today),
    frozenFrom: dayOrNull(doc.frozenFrom),
    freezes: (doc.freezes ?? []).map((f) => ({
      from: formatDay(f.from),
      to: formatDay(f.to),
      days: f.days,
    })),
    renewedFromId: doc.renewedFromId?.toHexString() ?? null,
    notes: doc.notes ?? null,
    canceledAt: doc.canceledAt ?? null,
    cancelReason: doc.cancelReason ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/** Memberships (one document per paid period). Every method filters by gym id. */
export function createMembershipRepo(db) {
  const col = db.collection(COLLECTION);

  return {
    listForMember(gymId, memberId) {
      return col.find({ gymId, memberId }).sort({ startDate: -1, _id: -1 }).toArray();
    },

    findById(gymId, id) {
      return col.findOne({ _id: id, gymId });
    },

    /**
     * A non-canceled membership of this member that overlaps [start, end]. A frozen one
     * counts as open-ended, because its end keeps moving until it is unfrozen.
     */
    findOverlap(gymId, memberId, start, end) {
      return col.findOne({
        gymId,
        memberId,
        $or: [
          { status: "frozen" },
          {
            status: { $in: ["active", "expired"] },
            startDate: { $lte: end },
            endDate: { $gte: start },
          },
        ],
      });
    },

    async insert(doc) {
      const { insertedId } = await col.insertOne(doc);
      return { _id: insertedId, ...doc };
    },

    freeze(gymId, id, today, now = new Date()) {
      return col.findOneAndUpdate(
        { _id: id, gymId, status: "active" },
        { $set: { status: "frozen", frozenFrom: today, updatedAt: now } },
        { returnDocument: "after" },
      );
    },

    /** Ends a freeze that began on `frozenFrom`, moving the end date by `days`. */
    unfreeze(gymId, id, { frozenFrom, today, days, newEndDate }, now = new Date()) {
      return col.findOneAndUpdate(
        { _id: id, gymId, status: "frozen", frozenFrom },
        {
          $set: { status: "active", frozenFrom: null, endDate: newEndDate, updatedAt: now },
          $push: { freezes: { from: frozenFrom, to: today, days } },
        },
        { returnDocument: "after" },
      );
    },

    /** Moves this member's later periods (renewals bought in advance) by `days`. */
    shiftLater(gymId, memberId, afterDay, days, now = new Date()) {
      if (days === 0) return;
      const shift = (field) => ({ $dateAdd: { startDate: field, unit: "day", amount: days } });
      return col.updateMany(
        { gymId, memberId, status: { $ne: "canceled" }, startDate: { $gt: afterDay } },
        [
          {
            $set: { startDate: shift("$startDate"), endDate: shift("$endDate"), updatedAt: now },
          },
        ],
      );
    },

    cancel(gymId, id, reason, now = new Date()) {
      return col.findOneAndUpdate(
        { _id: id, gymId, status: { $in: ["active", "frozen"] } },
        {
          $set: {
            status: "canceled",
            frozenFrom: null,
            canceledAt: now,
            cancelReason: reason ?? null,
            updatedAt: now,
          },
        },
        { returnDocument: "after" },
      );
    },

    /** Daily job: stored status active → expired once the end date has passed. */
    async expire(gymIds, today, now = new Date()) {
      const res = await col.updateMany(
        { gymId: { $in: gymIds }, status: "active", endDate: { $lt: today } },
        { $set: { status: "expired", expiredAt: now, updatedAt: now } },
      );
      return res.modifiedCount;
    },
  };
}
