import { COLLECTION, NAME_COLLATION } from "./repo.js";
import { createMemberRoutes, createTrainerRoutes } from "./routes.js";

/** Members module: member profiles (people who train at the gym), with or without an app login. */
export default {
  name: "members",
  indexes: {
    [COLLECTION]: [
      // Default list: by status, ordered by name (case-insensitive).
      { key: { gymId: 1, status: 1, name: 1 }, name: "gym_status_name", collation: NAME_COLLATION },
      {
        key: { gymId: 1, assignedTrainerId: 1, name: 1 },
        name: "gym_trainer_name",
        collation: NAME_COLLATION,
      },
      { key: { gymId: 1, email: 1 }, name: "gym_email" },
      // One profile per app account per gym (P2-08 links them).
      {
        key: { gymId: 1, userId: 1 },
        name: "gym_user_unique",
        unique: true,
        partialFilterExpression: { userId: { $type: "objectId" } },
      },
    ],
  },
  mount(gymRouter, deps) {
    gymRouter.use("/members", createMemberRoutes(deps));
    gymRouter.use("/trainers", createTrainerRoutes(deps));
  },
};
