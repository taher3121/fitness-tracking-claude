import { Router } from "express";
import { conflict, notFound } from "../../lib/errors.js";
import { parseObjectId } from "../../lib/ids.js";
import { isDuplicateKey } from "../../lib/mongo.js";
import { requirePermission } from "../../middleware/gym.js";
import { validate } from "../../middleware/validate.js";
import { createPlanRepo, toPlanDto } from "./repo.js";
import { createPlanSchema, listPlansQuery, updatePlanSchema } from "./schema.js";

const duplicateName = () => conflict("A plan with this name already exists");

/**
 * /api/v1/gyms/:gymSlug/membership-plans
 * Read: members:read (staff need plans to assign memberships). Write: gym:manage (pricing
 * is a gym setting). Plans are deactivated (PATCH { active: false }), never deleted, because
 * memberships keep pointing at them.
 */
export function createPlanRoutes({ db, gyms }) {
  const router = Router({ mergeParams: true });
  const plans = createPlanRepo(db);

  const planId = (req) => {
    const id = parseObjectId(req.params.id);
    if (!id) throw notFound("Plan not found");
    return id;
  };

  router.get(
    "/",
    requirePermission("members:read"),
    validate(listPlansQuery, "query"),
    async (req, res) => {
      const { active } = req.validatedQuery;
      const [items, meta] = await Promise.all([
        plans.list(req.gym.id, { active: active === undefined ? undefined : active === "true" }),
        gyms.findMeta(req.gym.id),
      ]);
      res.json({ plans: items.map(toPlanDto), currency: meta?.currency ?? "USD" });
    },
  );

  router.post(
    "/",
    requirePermission("gym:manage"),
    validate(createPlanSchema),
    async (req, res) => {
      try {
        const doc = await plans.create(req.gym.id, req.body, parseObjectId(req.user.id));
        res.status(201).json({ plan: toPlanDto(doc) });
      } catch (err) {
        if (isDuplicateKey(err)) throw duplicateName();
        throw err;
      }
    },
  );

  router.get("/:id", requirePermission("members:read"), async (req, res) => {
    const doc = await plans.findById(req.gym.id, planId(req));
    if (!doc) throw notFound("Plan not found");
    res.json({ plan: toPlanDto(doc) });
  });

  router.patch(
    "/:id",
    requirePermission("gym:manage"),
    validate(updatePlanSchema),
    async (req, res) => {
      const id = planId(req);
      let doc;
      try {
        doc = await plans.update(req.gym.id, id, req.body);
      } catch (err) {
        if (isDuplicateKey(err)) throw duplicateName();
        throw err;
      }
      if (!doc) throw notFound("Plan not found");
      res.json({ plan: toPlanDto(doc) });
    },
  );

  return router;
}
