"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/lib/auth-client";
import { Spinner } from "@/components/ui";
import { safeNext } from "./auth-helpers";

/**
 * Sign-in / sign-up are for signed-out users: anyone already signed in is sent to the
 * safe ?next= target (e.g. back to an invitation), else "/", which routes them to
 * onboarding or their gym. Honouring ?next= here also matters right after signing in,
 * when this effect and the form's own redirect race each other.
 */
export function RedirectIfSignedIn({ children }) {
  const { data: session, isPending } = useSession();
  const router = useRouter();
  const next = useSearchParams().get("next");

  useEffect(() => {
    if (session) router.replace(safeNext(next));
  }, [session, router, next]);

  if (isPending || session) {
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );
  }
  return children;
}
