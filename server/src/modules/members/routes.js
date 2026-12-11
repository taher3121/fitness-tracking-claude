import { Router } from "express";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { parseObjectId } from "../../lib/ids.js";
import { can } from "../../lib/permissions.js";
import { requirePermission } from "../../middleware/gym.js";
import { validate } from "../../middleware/validate.js";
import { createMemberRepo, toMemberDto } from "./repo.js";
import { memberScopeFor } from "./scope.js";
import { createMemberSchema, listMembersQuery, updateMemberSchema } from "./schema.js";

/**
 * /api/v1/gyms/:gymSlug/members
 * Read: members:read. Without members:read_all (trainers), only members assigned to the
 * viewer are visible; any other id answers 404. Write: members:write. Archive is a soft delete.
 */
/**
 * /api/v1/gyms/:gymSlug/trainers — people a member can be assigned to (members:read).
 * Coaching roles are those holding plans:manage (trainers and owners).
 */
export function createTrainerRoutes({ db }) {
  const router = Router({ mergeParams: true });
  const coachingRoles = ["owner", "staff", "trainer", "member"].filter((r) =>
    can(r, "plans:manage"),
  );

  router.get("/", requirePermission("members:read"), async (req, res) => {
    const rows = await db
      .collection("member")
      .aggregate([
        { $match: { organizationId: req.gym.id, role: { $in: coachingRoles } } },
        { $lookup: { from: "user", localField: "userId", foreignField: "_id", as: "user" } },
        { $unwind: "$user" },
        { $sort: { "user.name": 1 } },
        { $project: { _id: 0, id: { $toString: "$userId" }, name: "$user.name", role: 1 } },
      ])
      .toArray();
    res.json({ trainers: rows });
  });

  return router;
}

export function createMemberRoutes({ db, gyms }) {
  const router = Router({ mergeParams: true });
  const members = createMemberRepo(db);

  // A profile can only be assigned to someone in this gym whose role coaches members
  // (the roles that hold plans:manage: trainers and owners).
  async function assertTrainer(gymId, trainerId) {
    if (!trainerId) return;
    const membership = await gyms.findMembership(gymId, trainerId);
    if (!membership || !can(membership.role, "plans:manage")) {
      throw badRequest("Assigned trainer is not a trainer in this gym", {
        field: "assignedTrainerId",
      });
    }
  }

  const memberId = (req) => {
    const id = parseObjectId(req.params.id);
    if (!id) throw notFound("Member not found");
    return id;
  };

  router.get(
    "/",
    requirePermission("members:read"),
    validate(listMembersQuery, "query"),
    async (req, res) => {
      const query = req.validatedQuery;
      const { items, total } = await members.list(req.gym.id, query, memberScopeFor(req));
      res.json({
        members: items.map(toMemberDto),
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      });
    },
  );

  router.post(
    "/",
    requirePermission("members:write"),
    validate(createMemberSchema),
    async (req, res) => {
      await assertTrainer(req.gym.id, req.body.assignedTrainerId);
      const doc = await members.create(req.gym.id, req.body, parseObjectId(req.user.id));
      res.status(201).json({ member: toMemberDto(doc) });
    },
  );

  router.get("/:id", requirePermission("members:read"), async (req, res) => {
    const doc = await members.findById(req.gym.id, memberId(req), memberScopeFor(req));
    if (!doc) throw notFound("Member not found");
    res.json({ member: toMemberDto(doc) });
  });

  router.patch(
    "/:id",
    requirePermission("members:write"),
    validate(updateMemberSchema),
    async (req, res) => {
      const id = memberId(req);
      await assertTrainer(req.gym.id, req.body.assignedTrainerId);
      const doc = await members.update(req.gym.id, id, req.body);
      if (!doc) {
        const existing = await members.findById(req.gym.id, id, memberScopeFor(req));
        if (!existing) throw notFound("Member not found");
        throw conflict("This member is archived. Restore them before editing.");
      }
      res.json({ member: toMemberDto(doc) });
    },
  );

  router.post("/:id/archive", requirePermission("members:write"), async (req, res) => {
    const doc = await members.archive(req.gym.id, memberId(req));
    if (!doc) throw notFound("Member not found");
    res.json({ member: toMemberDto(doc) });
  });

  router.post("/:id/restore", requirePermission("members:write"), async (req, res) => {
    const id = memberId(req);
    const doc = await members.restore(req.gym.id, id);
    if (!doc) {
      const existing = await members.findById(req.gym.id, id, memberScopeFor(req));
      if (!existing) throw notFound("Member not found");
      throw conflict("This member is not archived");
    }
    res.json({ member: toMemberDto(doc) });
  });

  return router;
}
