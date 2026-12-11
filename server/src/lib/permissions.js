/**
 * Domain permissions per gym role (see the roles table in plan.md).
 * Routes check capabilities, never role names, so the table is the single source of truth.
 * The client mirrors this file in client/lib/permissions.js for showing/hiding UI.
 */
export const PERMISSIONS = {
  "gym:manage": ["owner"], // settings, billing, staff invites
  "members:read": ["owner", "staff", "trainer"], // without members:read_all: assigned members only
  "members:read_all": ["owner", "staff"], // every member of the gym, not just assigned ones
  "members:write": ["owner", "staff"],
  "payments:read": ["owner", "staff"], // payment history, receipts, dues
  "payments:write": ["owner", "staff"],
  "attendance:checkin": ["owner", "staff", "trainer"],
  "classes:manage": ["owner", "staff", "trainer"], // trainers: own classes only (Phase 4)
  "plans:manage": ["owner", "trainer"], // workout & diet plans
  "reports:read": ["owner", "staff", "trainer"], // scope narrows by role (Phase 7)
};

export function can(role, capability) {
  const allowed = PERMISSIONS[capability];
  if (!allowed) throw new Error(`Unknown capability: ${capability}`);
  return allowed.includes(role);
}

export function capabilitiesFor(role) {
  return Object.keys(PERMISSIONS).filter((cap) => PERMISSIONS[cap].includes(role));
}
