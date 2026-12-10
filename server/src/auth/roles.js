import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements, ownerAc, memberAc } from "better-auth/plugins/organization/access";

/** Per-gym roles. Stored on Better Auth's `member` document. */
export const GYM_ROLES = ["owner", "staff", "trainer", "member"];

// Better Auth's org-management permissions (invite, change roles, update gym).
// Only the owner manages the gym's people for now. Domain permissions
// (members, classes, ...) live in src/lib/permissions.js.
export const ac = createAccessControl(defaultStatements);

export const roles = {
  owner: ac.newRole(ownerAc.statements),
  staff: ac.newRole(memberAc.statements),
  trainer: ac.newRole(memberAc.statements),
  member: ac.newRole(memberAc.statements),
};
