import { Router } from "express";
import { resolveGym } from "../../middleware/gym.js";
import { notFound } from "../../lib/errors.js";
import { capabilitiesFor } from "../../lib/permissions.js";

/**
 * Gyms themselves are created with Better Auth (POST /api/auth/organization/create);
 * its afterCreateOrganization hook adds the gyms_meta record.
 */
export function createGymRoutes({ gyms }) {
  const router = Router();

  // Gyms the signed-in user belongs to (gym switcher).
  router.get("/me/gyms", async (req, res) => {
    res.json({ gyms: await gyms.listForUser(req.user.id) });
  });

  // Everything under /gyms/:gymSlug is tenant-scoped.
  const gymRouter = Router({ mergeParams: true });
  gymRouter.use(resolveGym(gyms));

  gymRouter.get("/", async (req, res) => {
    const meta = await gyms.findMeta(req.gym.id);
    if (!meta) throw notFound("Gym not found");
    res.json({
      gym: {
        id: req.gym.id.toHexString(),
        slug: req.gym.slug,
        name: req.gym.name,
        logo: req.gym.logo,
        timezone: meta.timezone,
        currency: meta.currency,
        plan: meta.plan,
        subscriptionStatus: meta.subscriptionStatus,
        trialEndsAt: meta.trialEndsAt,
      },
      membership: {
        role: req.membership.role,
        capabilities: capabilitiesFor(req.membership.role),
      },
    });
  });

  router.use("/gyms/:gymSlug", gymRouter);
  return { router, gymRouter };
}
