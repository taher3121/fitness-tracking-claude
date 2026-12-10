import { forbidden, notFound } from "../lib/errors.js";
import { can } from "../lib/permissions.js";

/**
 * Resolves :gymSlug and checks the signed-in user belongs to that gym.
 * Sets req.gym = { id (ObjectId), slug, name } and req.membership = { role }.
 * A gym the user is not part of answers 404, so gym slugs cannot be probed.
 * Every repository call below this middleware must be scoped by req.gym.id.
 */
export const resolveGym = (gyms) => async (req, res, next) => {
  const gym = await gyms.findBySlug(req.params.gymSlug);
  if (!gym) throw notFound("Gym not found");

  const membership = await gyms.findMembership(gym._id, req.user.id);
  if (!membership) throw notFound("Gym not found");

  req.gym = { id: gym._id, slug: gym.slug, name: gym.name, logo: gym.logo ?? null };
  req.membership = { id: membership._id, role: membership.role };
  next();
};

/** Allows the request only if the user's gym role has the capability. */
export const requirePermission = (capability) => (req, res, next) => {
  if (!req.membership || !can(req.membership.role, capability)) throw forbidden();
  next();
};
