import { Router } from "express";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { addDays, todayIn } from "../../lib/dates.js";
import { parseObjectId } from "../../lib/ids.js";
import { requirePermission } from "../../middleware/gym.js";
import { validate } from "../../middleware/validate.js";
import { createMemberRepo } from "../members/repo.js";
import { memberScopeFor } from "../members/scope.js";
import { createPlanRepo } from "../membership-plans/repo.js";
import { createMembershipRepo, toMembershipDto } from "./repo.js";
import { assignSchema, cancelSchema, emptySchema, renewSchema } from "./schema.js";
import { endDateFor, frozenDays, renewalStart, statusOn } from "./service.js";

/**
 * Memberships: one document per period a member pays for.
 *   GET  /members/:memberId/memberships          members:read (trainers: assigned members)
 *   POST /members/:memberId/memberships          members:write  assign a plan
 *   GET  /memberships/:id                         members:read
 *   POST /memberships/:id/renew                   members:write  new period after this one
 *   POST /memberships/:id/freeze | /unfreeze      members:write  end date moves by frozen days
 *   POST /memberships/:id/cancel                  members:write
 * "Today" is the gym's local date (gyms_meta.timezone).
 */
export function createMembershipRoutes({ db, gyms }) {
  const memberships = createMembershipRepo(db);
  const members = createMemberRepo(db);
  const plans = createPlanRepo(db);

  const gymToday = async (req) => todayIn((await gyms.findMeta(req.gym.id))?.timezone);

  const idParam = (req, name, label) => {
    const id = parseObjectId(req.params[name]);
    if (!id) throw notFound(`${label} not found`);
    return id;
  };

  /** The member, if the viewer may see them (trainers: assigned members only). */
  async function visibleMember(req, memberId) {
    const member = await members.findById(req.gym.id, memberId, memberScopeFor(req));
    if (!member) throw notFound("Member not found");
    return member;
  }

  /** The membership, if the viewer may see its member. */
  async function visibleMembership(req) {
    const m = await memberships.findById(req.gym.id, idParam(req, "id", "Membership"));
    if (!m) throw notFound("Membership not found");
    await visibleMember(req, m.memberId).catch(() => {
      throw notFound("Membership not found");
    });
    return m;
  }

  async function activePlan(req, planId) {
    const plan = await plans.findById(req.gym.id, parseObjectId(planId));
    if (!plan) throw badRequest("Plan not found", { field: "planId" });
    if (!plan.active) throw badRequest("This plan is no longer offered", { field: "planId" });
    return plan;
  }

  async function assertNoOverlap(req, memberId, start, end) {
    const clash = await memberships.findOverlap(req.gym.id, memberId, start, end);
    if (clash) {
      throw conflict(
        clash.status === "frozen"
          ? "This member has a frozen membership. Unfreeze it first."
          : "This member already has a membership for these dates. Renew it instead.",
      );
    }
  }

  function newPeriod(req, { member, plan, startDate, amount, notes, renewedFromId = null }) {
    const now = new Date();
    return {
      gymId: req.gym.id,
      memberId: member._id,
      planId: plan._id,
      planName: plan.name,
      durationDays: plan.durationDays,
      classCredits: plan.classCredits ?? null,
      amount: amount ?? plan.price,
      startDate,
      endDate: endDateFor(startDate, plan.durationDays),
      status: "active",
      frozenFrom: null,
      freezes: [],
      renewedFromId,
      notes: notes ?? null,
      canceledAt: null,
      cancelReason: null,
      createdBy: parseObjectId(req.user.id),
      createdAt: now,
      updatedAt: now,
    };
  }

  const memberRouter = Router({ mergeParams: true });

  memberRouter.get("/", requirePermission("members:read"), async (req, res) => {
    const member = await visibleMember(req, idParam(req, "memberId", "Member"));
    const [items, today] = await Promise.all([
      memberships.listForMember(req.gym.id, member._id),
      gymToday(req),
    ]);
    res.json({ memberships: items.map((m) => toMembershipDto(m, today)) });
  });

  memberRouter.post(
    "/",
    requirePermission("members:write"),
    validate(assignSchema),
    async (req, res) => {
      const member = await visibleMember(req, idParam(req, "memberId", "Member"));
      if (member.status === "archived") {
        throw conflict("This member is archived. Restore them first.");
      }
      const [plan, today] = await Promise.all([activePlan(req, req.body.planId), gymToday(req)]);
      const startDate = req.body.startDate ?? today;
      const doc = newPeriod(req, { member, plan, startDate, ...req.body });
      await assertNoOverlap(req, member._id, doc.startDate, doc.endDate);
      const saved = await memberships.insert(doc);
      res.status(201).json({ membership: toMembershipDto(saved, today) });
    },
  );

  const router = Router({ mergeParams: true });

  router.get("/:id", requirePermission("members:read"), async (req, res) => {
    const [m, today] = await Promise.all([visibleMembership(req), gymToday(req)]);
    res.json({ membership: toMembershipDto(m, today) });
  });

  router.post(
    "/:id/renew",
    requirePermission("members:write"),
    validate(renewSchema),
    async (req, res) => {
      const [current, today] = await Promise.all([visibleMembership(req), gymToday(req)]);
      const status = statusOn(current, today);
      if (status === "canceled") throw conflict("A canceled membership cannot be renewed");
      if (status === "frozen") throw conflict("Unfreeze this membership before renewing it");

      const member = await visibleMember(req, current.memberId);
      if (member.status === "archived") {
        throw conflict("This member is archived. Restore them first.");
      }
      const plan = await activePlan(req, req.body.planId ?? current.planId.toHexString());
      const doc = newPeriod(req, {
        member,
        plan,
        startDate: renewalStart(current.endDate, today),
        amount: req.body.amount,
        notes: req.body.notes,
        renewedFromId: current._id,
      });
      await assertNoOverlap(req, member._id, doc.startDate, doc.endDate);
      const saved = await memberships.insert(doc);
      res.status(201).json({ membership: toMembershipDto(saved, today) });
    },
  );

  router.post(
    "/:id/freeze",
    requirePermission("members:write"),
    validate(emptySchema),
    async (req, res) => {
      const [m, today] = await Promise.all([visibleMembership(req), gymToday(req)]);
      if (statusOn(m, today) !== "active") {
        throw conflict("Only a membership that is currently active can be frozen");
      }
      const doc = await memberships.freeze(req.gym.id, m._id, today);
      if (!doc) throw conflict("This membership changed. Reload and try again.");
      res.json({ membership: toMembershipDto(doc, today) });
    },
  );

  router.post(
    "/:id/unfreeze",
    requirePermission("members:write"),
    validate(emptySchema),
    async (req, res) => {
      const [m, today] = await Promise.all([visibleMembership(req), gymToday(req)]);
      if (m.status !== "frozen") throw conflict("This membership is not frozen");

      const days = frozenDays(m.frozenFrom, today);
      // Later periods (renewals bought in advance) move too, so they don't overlap.
      await memberships.shiftLater(req.gym.id, m.memberId, m.endDate, days);
      const doc = await memberships.unfreeze(req.gym.id, m._id, {
        frozenFrom: m.frozenFrom,
        today,
        days,
        newEndDate: addDays(m.endDate, days),
      });
      if (!doc) throw conflict("This membership changed. Reload and try again.");
      res.json({ membership: toMembershipDto(doc, today) });
    },
  );

  router.post(
    "/:id/cancel",
    requirePermission("members:write"),
    validate(cancelSchema),
    async (req, res) => {
      const [m, today] = await Promise.all([visibleMembership(req), gymToday(req)]);
      const status = statusOn(m, today);
      if (status === "canceled") throw conflict("This membership is already canceled");
      if (status === "expired") throw conflict("An expired membership cannot be canceled");
      const doc = await memberships.cancel(req.gym.id, m._id, req.body.reason);
      if (!doc) throw conflict("This membership changed. Reload and try again.");
      res.json({ membership: toMembershipDto(doc, today) });
    },
  );

  return { memberRouter, router };
}
