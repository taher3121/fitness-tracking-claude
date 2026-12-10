"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import {
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { useCurrentGym } from "./gym-context";

/** Shown when the user's gym role lacks the capability a page needs. */
export function NoAccess({ title = "You don't have access to this page" }) {
  const { gym } = useCurrentGym();
  return (
    <Card className="mx-auto mt-8 max-w-md text-center">
      <CardHeader className="items-center">
        <span className="flex size-10 items-center justify-center rounded-full bg-muted">
          <Lock className="size-5 text-muted-foreground" aria-hidden />
        </span>
        <CardTitle as="h1">{title}</CardTitle>
        <CardDescription>
          Your role in {gym.name} doesn&apos;t include this. Ask the gym owner if you need it.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Link href={`/g/${gym.slug}/dashboard`} className={buttonVariants({ variant: "outline" })}>
          Back to dashboard
        </Link>
      </CardContent>
    </Card>
  );
}

/**
 * Renders children only if the user's role has `capability`; otherwise <NoAccess />.
 * UX only: the API enforces the same capability on every request.
 */
export function RequireCapability({ capability, children }) {
  const { hasCapability } = useCurrentGym();
  return hasCapability(capability) ? children : <NoAccess />;
}
