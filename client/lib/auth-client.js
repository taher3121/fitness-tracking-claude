import { createAuthClient } from "better-auth/react";
import { adminClient, organizationClient } from "better-auth/client/plugins";

/**
 * Better Auth client. Requests go to /api/auth on the website's own origin, and the
 * Next.js rewrite forwards them to the Express API, so auth cookies stay first-party.
 *
 * baseURL is set explicitly so env vars such as BETTER_AUTH_URL can never point the
 * browser at the API's own domain. In the browser it is the current origin. On the
 * server (prerender/SSR) there is no window, and auth calls are only made from client
 * effects and event handlers, so the relative fallback "/api/auth" is never fetched there.
 */
export const authClient = createAuthClient({
  baseURL: typeof window === "undefined" ? undefined : window.location.origin,
  basePath: "/api/auth",
  plugins: [organizationClient(), adminClient()],
});

export const { signIn, signUp, signOut, useSession, organization } = authClient;
