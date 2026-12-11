import { COLLECTION, NAME_COLLATION } from "./repo.js";
import { createPlanRoutes } from "./routes.js";

/** Membership plans module: what a gym sells (duration, price, optional class credits). */
export default {
  name: "membership-plans",
  indexes: {
    [COLLECTION]: [
      // Plan names are unique per gym, ignoring case; also serves the list query.
      {
        key: { gymId: 1, name: 1 },
        name: "gym_name_unique",
        unique: true,
        collation: NAME_COLLATION,
      },
    ],
  },
  mount(gymRouter, deps) {
    gymRouter.use("/membership-plans", createPlanRoutes(deps));
  },
};
