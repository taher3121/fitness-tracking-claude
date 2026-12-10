"use client";

import { createContext, useContext } from "react";

const GymContext = createContext(null);

/**
 * Provides the gym workspace state to the layout chrome and to pages:
 *   { status: "signedOut" | "loading" | "ready" | "notFound" | "error",
 *     gym, membership, hasCapability(cap), error, refetch, isRefetching }
 * `gym`/`membership` are set only when status === "ready".
 */
export function GymProvider({ value, children }) {
  return <GymContext.Provider value={value}>{children}</GymContext.Provider>;
}

/** Raw workspace state, any status. Used by the shell and the GymPage gate. */
export function useGymState() {
  const ctx = useContext(GymContext);
  if (!ctx) throw new Error("useGymState must be used inside the gym workspace layout");
  return ctx;
}

/**
 * The loaded gym: { gym, membership: { role, capabilities }, hasCapability(cap) }.
 * Only valid inside <GymPage> (which renders its children once the gym is ready).
 */
export function useCurrentGym() {
  const ctx = useGymState();
  if (ctx.status !== "ready") throw new Error("useCurrentGym used before the gym loaded");
  return ctx;
}

/** Builds the context value from the useGym() query (and session state). */
export function makeGymState({ signedOut, query }) {
  const { data, error, isPending, refetch, isRefetching } = query;
  const base = {
    error,
    refetch,
    isRefetching,
    gym: null,
    membership: null,
    hasCapability: () => false,
  };
  if (signedOut) return { ...base, status: "signedOut" };
  if (error?.status === 404) return { ...base, status: "notFound" };
  if (error) return { ...base, status: "error" };
  if (isPending || !data) return { ...base, status: "loading" };

  const capabilities = data.membership.capabilities ?? [];
  return {
    ...base,
    status: "ready",
    gym: data.gym,
    membership: data.membership,
    hasCapability: (cap) => capabilities.includes(cap),
  };
}

export const ROLE_LABELS = {
  owner: "Owner",
  staff: "Staff",
  trainer: "Trainer",
  member: "Member",
};
