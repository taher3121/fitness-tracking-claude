import { Router } from "express";
import { requireSession } from "./middleware/session.js";
import { resolveGym } from "./middleware/gym.js";
import { createGymRepo } from "./modules/gyms/repo.js";
import { MODULES } from "./modules/index.js";

/**
 * /api/v1 — every route here requires a signed-in user.
 * Routes come from the module registry (modules/index.js); nothing feature-specific lives here.
 */
export function createV1Router({ db, auth, modules = MODULES }) {
  const router = Router();
  router.use(requireSession(auth));

  const gyms = createGymRepo(db);
  const deps = { db, auth, gyms };

  // Everything under /gyms/:gymSlug is tenant-scoped: resolveGym runs first, for every module.
  const gymRouter = Router({ mergeParams: true });
  gymRouter.use(resolveGym(gyms));

  for (const mod of modules) {
    mod.mountRoot?.(router, deps);
    mod.mount?.(gymRouter, deps);
  }

  router.use("/gyms/:gymSlug", gymRouter);
  return router;
}
