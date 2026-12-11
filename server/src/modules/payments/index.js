import { COUNTERS } from "../../lib/counters.js";
import { COLLECTION } from "./repo.js";
import { createPaymentRoutes } from "./routes.js";

/** Payments module: money received from members, with per-gym receipt numbers and dues. */
export default {
  name: "payments",
  indexes: {
    [COLLECTION]: [
      { key: { gymId: 1, receiptNo: 1 }, name: "gym_receipt_unique", unique: true },
      { key: { gymId: 1, paidAt: -1 }, name: "gym_paid" },
      { key: { gymId: 1, memberId: 1, paidAt: -1 }, name: "gym_member_paid" },
      { key: { gymId: 1, membershipId: 1 }, name: "gym_membership" },
    ],
    // Per-gym sequences (receipt numbers); one document per { gymId, name }.
    [COUNTERS]: [{ key: { gymId: 1, name: 1 }, name: "gym_name_unique", unique: true }],
  },
  mount(gymRouter, deps) {
    const { memberRouter, router } = createPaymentRoutes(deps);
    gymRouter.use("/members/:memberId", memberRouter);
    gymRouter.use("/payments", router);
  },
};
