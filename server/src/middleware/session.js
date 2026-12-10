import { fromNodeHeaders } from "better-auth/node";
import { forbidden, unauthorized } from "../lib/errors.js";

/** Loads the Better Auth session into req.user / req.session, or responds 401. */
export const requireSession = (auth) => async (req, res, next) => {
  const result = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!result) throw unauthorized();
  if (result.user.banned) throw forbidden("This account is suspended");
  req.user = result.user;
  req.session = result.session;
  next();
};

/** Platform super admin (Better Auth admin plugin role). */
export const requireSuperAdmin = (req, res, next) => {
  if (req.user?.role !== "admin") throw forbidden();
  next();
};
