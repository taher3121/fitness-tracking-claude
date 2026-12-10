"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth-client";
import { Spinner } from "@/components/ui";

/**
 * Sign-in / sign-up are for signed-out users: anyone already signed in is sent to "/",
 * which routes them to onboarding or their gym.
 */
export function RedirectIfSignedIn({ children }) {
  const { data: session, isPending } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (session) router.replace("/");
  }, [session, router]);

  if (isPending || session) {
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );
  }
  return children;
}
