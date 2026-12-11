/**
 * Feature module registry: the ONE list of server features.
 * Adding a feature = create modules/<name>/index.js and add one line below.
 *
 * Module shape (all fields except `name` optional):
 *   {
 *     name: "members",
 *     indexes: { memberProfiles: [{ key: { gymId: 1, name: 1 } }] },  // created on boot
 *     mountRoot(router, deps) {},   // routes under /api/v1 (signed in, not gym-scoped)
 *     mount(gymRouter, deps) {},    // routes under /api/v1/gyms/:gymSlug (req.gym, req.membership set)
 *   }
 * deps = { db, auth, gyms } where gyms is the gym repo (modules/gyms/repo.js).
 * Inside mount(), use paths relative to the gym, e.g. gymRouter.use("/members", router).
 */
import gyms from "./gyms/index.js";
import members from "./members/index.js";
import membershipPlans from "./membership-plans/index.js";
import memberships from "./memberships/index.js";
import payments from "./payments/index.js";

export const MODULES = [gyms, members, membershipPlans, memberships, payments];
