import { ObjectId } from "mongodb";
import { TRIAL_DAYS, TRIAL_PLAN } from "../../lib/plans.js";

// Better Auth stores ids as ObjectId in `_id` and in references (userId, organizationId).
const toId = (id) => (id instanceof ObjectId ? id : new ObjectId(String(id)));

export function createGymRepo(db) {
  const orgs = db.collection("organization");
  const members = db.collection("member");
  const meta = db.collection("gyms_meta");

  return {
    /** Creates the gym's SaaS record when Better Auth creates the organization. */
    async createMeta(gymId, now = new Date()) {
      await meta.insertOne({
        gymId: toId(gymId),
        plan: TRIAL_PLAN,
        subscriptionStatus: "trialing",
        trialEndsAt: new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
        timezone: "UTC",
        currency: "USD",
        createdAt: now,
        updatedAt: now,
      });
    },

    findBySlug(slug) {
      return orgs.findOne({ slug });
    },

    findMembership(gymId, userId) {
      return members.findOne({ organizationId: toId(gymId), userId: toId(userId) });
    },

    findMeta(gymId) {
      return meta.findOne({ gymId: toId(gymId) });
    },

    /** Every gym the user belongs to, with their role in it. */
    listForUser(userId) {
      return members
        .aggregate([
          { $match: { userId: toId(userId) } },
          {
            $lookup: {
              from: "organization",
              localField: "organizationId",
              foreignField: "_id",
              as: "gym",
            },
          },
          { $unwind: "$gym" },
          { $sort: { "gym.name": 1 } },
          {
            $project: {
              _id: 0,
              id: { $toString: "$gym._id" },
              name: "$gym.name",
              slug: "$gym.slug",
              logo: { $ifNull: ["$gym.logo", null] },
              role: 1,
            },
          },
        ])
        .toArray();
    },
  };
}
