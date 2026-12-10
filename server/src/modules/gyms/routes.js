import { Router } from "express";
import { notFound } from "../../lib/errors.js";
import { capabilitiesFor } from "../../lib/permissions.js";

/**
 * Gyms themselves are created with Better Auth (POST /api/auth/organization/create);
 * its afterCreateOrganization hook adds the gyms_meta record.
 */

/** Mounted on /api/v1 (not gym-scoped). */
export function createGymRootRoutes({ gyms }) {
  const router = Router();

  // Gyms the signed-in user belongs to (gym switcher).
  router.get("/me/gyms", async (req, res) => {
    res.json({ gyms: await gyms.listForUser(req.user.id) });
  });

  return router;
}

/** Mounted on /api/v1/gyms/:gymSlug, after resolveGym. */
export function createGymScopedRoutes({ gyms }) {
  const router = Router({ mergeParams: true });

  router.get("/", async (req, res) => {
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

  return router;
}
