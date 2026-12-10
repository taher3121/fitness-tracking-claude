"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronsUpDown, LogOut } from "lucide-react";
import { signOut, useSession } from "@/lib/auth-client";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "./menu";

/** Signed-in user's name/email with a sign-out action. */
export function UserMenu() {
  const { data: session } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);
  const user = session?.user;

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      router.replace("/sign-in");
      // Drop every cached response so the next user never sees this user's data.
      queryClient.clear();
    }
  };

  return (
    <Menu
      label="Account"
      side="top"
      className="w-full"
      trigger={
        <span className="flex w-full items-center gap-2 rounded-md p-2 hover:bg-muted">
          <span
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium"
          >
            {user?.name?.[0]?.toUpperCase() ?? "?"}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium">{user?.name}</span>
            <span className="truncate text-xs text-muted-foreground">{user?.email}</span>
          </span>
          <ChevronsUpDown className="size-4 text-muted-foreground" aria-hidden />
        </span>
      }
    >
      {(close) => (
        <>
          <MenuLabel>{user?.email}</MenuLabel>
          <MenuSeparator />
          <MenuItem
            disabled={signingOut}
            onClick={() => {
              close();
              handleSignOut();
            }}
          >
            <LogOut className="size-4" aria-hidden />
            {signingOut ? "Signing out…" : "Sign out"}
          </MenuItem>
        </>
      )}
    </Menu>
  );
}
