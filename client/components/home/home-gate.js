"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth-client";
import { useMyGyms } from "@/lib/queries";
import { Alert, Button, Spinner } from "@/components/ui";
import { GymPicker } from "./gym-picker";

function FullPageSpinner({ label }) {
  return (
    <div className="flex flex-1 items-center justify-center py-24">
      <Spinner label={label} />
    </div>
  );
}

/**
 * Decides what "/" shows:
 * - signed out: the landing page (passed in as children, rendered on the server)
 * - signed in with 0 gyms: go to /onboarding
 * - signed in with 1 gym: go to that gym's dashboard
 * - signed in with 2+ gyms: a gym picker
 */
export function HomeGate({ children }) {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = useSession();
  const signedIn = Boolean(session);
  const gymsQuery = useMyGyms({ enabled: signedIn });
  const gyms = gymsQuery.data;

  const target =
    signedIn && gyms
      ? gyms.length === 0
        ? "/onboarding"
        : gyms.length === 1
          ? `/g/${gyms[0].slug}/dashboard`
          : null
      : null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (sessionPending) return <FullPageSpinner label="Loading" />;
  if (!signedIn) return children;

  if (gymsQuery.isError) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-6 py-24">
        <Alert variant="error" title="Could not load your gyms">
          {gymsQuery.error?.message ?? "Something went wrong."}
        </Alert>
        <Button
          variant="outline"
          onClick={() => gymsQuery.refetch()}
          loading={gymsQuery.isFetching}
          className="self-start"
        >
          Try again
        </Button>
      </main>
    );
  }

  if (!gyms || target) return <FullPageSpinner label="Opening your gym" />;

  return <GymPicker gyms={gyms} userName={session.user.name} />;
}
