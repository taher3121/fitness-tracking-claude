"use client";

import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { signOut } from "@/lib/auth-client";

/**
 * Signs out and lands on /sign-in.
 *
 * Uses a full page load instead of router.replace: right after signOut() resolves,
 * Better Auth's useSession store still holds the old session for a moment. A client-side
 * navigation to /sign-in renders RedirectIfSignedIn with that stale session, which sends
 * the user on to "/" (where they then see the landing page). A full load starts from a
 * clean slate: no stale session, no cached queries, no hidden cacheComponents routes
 * holding the previous user's pages.
 */
export function useSignOut() {
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = useCallback(async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      // Drop every cached response so the next user never sees this user's data.
      queryClient.clear();
      window.location.replace("/sign-in");
    }
  }, [queryClient]);

  return { signOut: handleSignOut, signingOut };
}
