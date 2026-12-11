import { parseObjectId } from "../../lib/ids.js";
import { can } from "../../lib/permissions.js";
import { viewerScope } from "./repo.js";

/**
 * The member-visibility scope for the signed-in user in this gym: null (all members) with
 * members:read_all, otherwise only members assigned to them. Use it for every read of
 * member data, including data hanging off a member (memberships, payments...).
 */
export const memberScopeFor = (req) =>
  viewerScope({
    canReadAll: can(req.membership.role, "members:read_all"),
    userId: parseObjectId(req.user.id),
  });
