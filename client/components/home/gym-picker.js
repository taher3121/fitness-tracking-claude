"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Dumbbell, Plus } from "lucide-react";
import { signOut } from "@/lib/auth-client";
import { Badge, Button, Card, buttonVariants } from "@/components/ui";

export const ROLE_LABELS = {
  owner: "Owner",
  staff: "Staff",
  trainer: "Trainer",
  member: "Member",
};

/** Shown on "/" when the signed-in user belongs to more than one gym. */
export function GymPicker({ gyms, userName }) {
  const router = useRouter();
  const queryClient = useQueryClient();

  async function handleSignOut() {
    await signOut();
    queryClient.clear();
    router.replace("/");
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-6 py-12">
      <header className="mb-8 flex items-center justify-between gap-4">
        <span className="flex items-center gap-2 text-lg font-semibold">
          <Dumbbell className="size-5 text-brand" aria-hidden />
          GymOS
        </span>
        <Button variant="ghost" size="sm" onClick={handleSignOut}>
          Sign out
        </Button>
      </header>

      <h1 className="text-2xl font-bold tracking-tight">
        {userName ? `Welcome back, ${userName.split(" ")[0]}` : "Welcome back"}
      </h1>
      <p className="mt-1 text-muted-foreground">Choose a gym to open.</p>

      <ul className="mt-6 flex flex-col gap-3">
        {gyms.map((gym) => (
          <li key={gym.id}>
            <Card className="transition-colors hover:bg-muted">
              <Link
                href={`/g/${gym.slug}/dashboard`}
                className="flex items-center gap-4 rounded-lg p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span
                  className="flex size-10 shrink-0 items-center justify-center rounded-md bg-brand-soft font-semibold text-brand-hover"
                  aria-hidden
                >
                  {gym.name.charAt(0).toUpperCase()}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{gym.name}</span>
                  <span className="truncate text-sm text-muted-foreground">/g/{gym.slug}</span>
                </span>
                <Badge variant={gym.role === "owner" ? "brand" : "neutral"}>
                  {ROLE_LABELS[gym.role] ?? gym.role}
                </Badge>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            </Card>
          </li>
        ))}
      </ul>

      <Link
        href="/onboarding"
        className={buttonVariants({ variant: "outline", className: "mt-6 self-start" })}
      >
        <Plus className="size-4" aria-hidden />
        Create another gym
      </Link>
    </main>
  );
}
