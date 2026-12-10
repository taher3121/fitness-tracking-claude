/** SaaS tiers. Limits and feature flags are enforced in Phase 6. */
export const PLANS = {
  basic: { name: "Basic", maxMembers: 100, maxStaff: 3 },
  pro: { name: "Pro", maxMembers: 500, maxStaff: 15 },
  enterprise: { name: "Enterprise", maxMembers: Infinity, maxStaff: Infinity },
};

export const TRIAL_PLAN = "pro";
export const TRIAL_DAYS = 14;
