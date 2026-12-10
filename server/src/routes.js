import { Router } from "express";
import { requireSession } from "./middleware/session.js";
import { createGymRepo } from "./modules/gyms/repo.js";
import { createGymRoutes } from "./modules/gyms/routes.js";

/** /api/v1 — every route here requires a signed-in user. */
export function createV1Router({ db, auth }) {
  const router = Router();
  router.use(requireSession(auth));

  const gyms = createGymRepo(db);
  const gymRoutes = createGymRoutes({ gyms });
  router.use(gymRoutes.router);

  // Feature modules (Phase 2+) mount on gymRoutes.gymRouter, e.g.
  // gymRoutes.gymRouter.use("/members", createMemberRoutes(...));

  return router;
}
