"use client";

import Link from "next/link";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { useMyGyms } from "@/lib/queries";
import { Spinner } from "@/components/ui";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "./menu";
import { ROLE_LABELS, useCurrentGym } from "./gym-context";

function GymInitial({ name }) {
  return (
    <span
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded-md bg-brand text-sm font-semibold text-brand-foreground"
    >
      {name?.[0]?.toUpperCase() ?? "?"}
    </span>
  );
}

/** Current gym + role; the menu switches to another gym or starts onboarding. */
export function GymSwitcher({ onNavigate }) {
  const { gym, membership } = useCurrentGym();
  const { data: gyms, isPending, isError } = useMyGyms();

  return (
    <Menu
      label="Switch gym"
      className="w-full"
      trigger={
        <span className="flex w-full items-center gap-2 rounded-md p-2 hover:bg-muted">
          <GymInitial name={gym.name} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold">{gym.name}</span>
            <span className="truncate text-xs text-muted-foreground">
              {ROLE_LABELS[membership.role] ?? membership.role}
            </span>
          </span>
          <ChevronsUpDown className="size-4 text-muted-foreground" aria-hidden />
        </span>
      }
    >
      {(close) => (
        <>
          <MenuLabel>Your gyms</MenuLabel>
          {isPending && (
            <div className="flex justify-center p-2">
              <Spinner size="sm" label="Loading gyms" />
            </div>
          )}
          {isError && <p className="px-2 py-1 text-sm text-red-600">Could not load your gyms.</p>}
          {gyms?.map((g) => (
            <MenuItem
              key={g.id}
              as={Link}
              href={`/g/${g.slug}/dashboard`}
              aria-current={g.slug === gym.slug ? "true" : undefined}
              onClick={() => {
                close();
                onNavigate?.();
              }}
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{g.name}</span>
                <span className="text-xs text-muted-foreground">
                  {ROLE_LABELS[g.role] ?? g.role}
                </span>
              </span>
              {g.slug === gym.slug && <Check className="size-4 text-brand" aria-hidden />}
            </MenuItem>
          ))}
          <MenuSeparator />
          <MenuItem
            as={Link}
            href="/onboarding"
            onClick={() => {
              close();
              onNavigate?.();
            }}
          >
            <Plus className="size-4" aria-hidden />
            Create a gym
          </MenuItem>
        </>
      )}
    </Menu>
  );
}
