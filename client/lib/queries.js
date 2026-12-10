"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

/**
 * Shared query keys and hooks. Features add their own keys here so cache
 * invalidation stays consistent (e.g. after creating a gym, invalidate queryKeys.myGyms).
 */
export const queryKeys = {
  myGyms: ["me", "gyms"],
  gym: (slug) => ["gyms", slug],
  invitation: (id) => ["invitations", id],
  staffMembers: (slug) => ["gyms", slug, "staff", "members"],
  staffInvitations: (slug) => ["gyms", slug, "staff", "invitations"],
};

/** Gyms the signed-in user belongs to: [{ id, name, slug, logo, role }]. */
export function useMyGyms(options = {}) {
  return useQuery({
    queryKey: queryKeys.myGyms,
    queryFn: async ({ signal }) => (await api.get("/me/gyms", { signal })).gyms,
    ...options,
  });
}

/** One gym plus the caller's membership: { gym, membership: { role, capabilities } }. */
export function useGym(slug, options = {}) {
  return useQuery({
    queryKey: queryKeys.gym(slug),
    queryFn: ({ signal }) => api.get(`/gyms/${encodeURIComponent(slug)}`, { signal }),
    enabled: Boolean(slug),
    ...options,
  });
}
