"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/queries";

/**
 * Data hooks for the members pages (server: modules/members, memberships, payments).
 * The server applies permissions and the trainer scope; these hooks just fetch.
 */

const gymPath = (gym) => `/gyms/${encodeURIComponent(gym.slug)}`;

/** One page of members: { members, page, limit, total, totalPages }. */
export function useMembers(gym, query) {
  return useQuery({
    queryKey: queryKeys.members(gym.slug, query),
    queryFn: ({ signal }) => api.get(`${gymPath(gym)}/members`, { query, signal }),
    placeholderData: keepPreviousData, // keep the old page on screen while the next loads
  });
}

export function useMember(gym, id) {
  return useQuery({
    queryKey: queryKeys.member(gym.slug, id),
    queryFn: async ({ signal }) =>
      (await api.get(`${gymPath(gym)}/members/${encodeURIComponent(id)}`, { signal })).member,
    enabled: Boolean(id),
  });
}

/** People a member can be assigned to: [{ id, name, role }]. */
export function useTrainers(gym) {
  return useQuery({
    queryKey: queryKeys.trainers(gym.slug),
    queryFn: async ({ signal }) => (await api.get(`${gymPath(gym)}/trainers`, { signal })).trainers,
    staleTime: 5 * 60 * 1000,
  });
}

export function useMemberships(gym, memberId, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.memberships(gym.slug, memberId),
    queryFn: async ({ signal }) =>
      (await api.get(`${gymPath(gym)}/members/${memberId}/memberships`, { signal })).memberships,
    enabled: enabled && Boolean(memberId),
  });
}

/** The member's latest payments (newest first). */
export function useMemberPayments(gym, memberId, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.memberPayments(gym.slug, memberId),
    queryFn: ({ signal }) =>
      api.get(`${gymPath(gym)}/payments`, { query: { memberId, limit: 50 }, signal }),
    enabled: enabled && Boolean(memberId),
  });
}

function useMemberMutation(gym, mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (member) => {
      queryClient.setQueryData(queryKeys.member(gym.slug, member.id), member);
      return queryClient.invalidateQueries({ queryKey: queryKeys.membersAll(gym.slug) });
    },
  });
}

/** Create ({ body }) or update ({ id, body }) a member. Resolves to the saved member. */
export function useSaveMember(gym) {
  return useMemberMutation(gym, async ({ id, body }) => {
    const res = id
      ? await api.patch(`${gymPath(gym)}/members/${id}`, body)
      : await api.post(`${gymPath(gym)}/members`, body);
    return res.member;
  });
}

/** Archive or restore: ({ id, action: "archive" | "restore" }). */
export function useArchiveMember(gym) {
  return useMemberMutation(
    gym,
    async ({ id, action }) => (await api.post(`${gymPath(gym)}/members/${id}/${action}`)).member,
  );
}
