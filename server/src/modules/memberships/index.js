import { COLLECTION } from "./repo.js";
import { createMembershipRoutes } from "./routes.js";

/** Memberships module: plan periods assigned to members (assign, renew, freeze, cancel). */
export default {
  name: "memberships",
  indexes: {
    [COLLECTION]: [
      { key: { gymId: 1, memberId: 1, startDate: -1 }, name: "gym_member_start" },
      // Expiry job and "expiring soon" lists.
      { key: { gymId: 1, status: 1, endDate: 1 }, name: "gym_status_end" },
    ],
  },
  mount(gymRouter, deps) {
    const { memberRouter, router } = createMembershipRoutes(deps);
    gymRouter.use("/members/:memberId/memberships", memberRouter);
    gymRouter.use("/memberships", router);
  },
};
