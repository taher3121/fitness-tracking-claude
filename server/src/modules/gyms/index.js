import { createGymRootRoutes, createGymScopedRoutes } from "./routes.js";

/** Gyms module: gym switcher list, gym details, and the gyms_meta collection. */
export default {
  name: "gyms",
  indexes: {
    gyms_meta: [{ key: { gymId: 1 }, unique: true }],
  },
  mountRoot(router, deps) {
    router.use(createGymRootRoutes(deps));
  },
  mount(gymRouter, deps) {
    gymRouter.use(createGymScopedRoutes(deps));
  },
};
