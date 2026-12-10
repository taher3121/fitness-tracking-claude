"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { organization } from "@/lib/auth-client";
import { queryKeys } from "@/lib/queries";

/**
 * Data hooks for the staff page, built on Better Auth's organization endpoints:
 *   GET  /organization/list-members        { organizationId, limit }
 *   GET  /organization/list-invitations    { organizationId }
 *   POST /organization/invite-member       { email, role, organizationId, resend? }
 *   POST /organization/cancel-invitation   { invitationId }
 *   POST /organization/update-member-role  { memberId, role, organizationId }
 *   POST /organization/remove-member       { memberIdOrEmail, organizationId }
 * The server checks permissions (only the owner role can manage people).
 */

// Better Auth's client returns { data, error } instead of throwing.
async function unwrap(promise) {
  const { data, error } = await promise;
  if (error) {
    const err = new Error(error.message || "Request failed");
    err.code = error.code;
    err.status = error.status;
    throw err;
  }
  return data;
}

const MEMBER_LIMIT = 500;

export function useStaffMembers(gym) {
  return useQuery({
    queryKey: queryKeys.staffMembers(gym.slug),
    queryFn: async () => {
      const data = await unwrap(
        organization.listMembers({ query: { organizationId: gym.id, limit: MEMBER_LIMIT } }),
      );
      return data.members ?? [];
    },
  });
}

export function useStaffInvitations(gym) {
  return useQuery({
    queryKey: queryKeys.staffInvitations(gym.slug),
    queryFn: async () =>
      (await unwrap(organization.listInvitations({ query: { organizationId: gym.id } }))) ?? [],
  });
}

function useInvalidate(gym) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.staffMembers(gym.slug) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.staffInvitations(gym.slug) }),
    ]);
}

export function useInviteMember(gym) {
  const invalidate = useInvalidate(gym);
  return useMutation({
    mutationFn: ({ email, role, resend = false }) =>
      unwrap(organization.inviteMember({ email, role, organizationId: gym.id, resend })),
    onSuccess: invalidate,
  });
}

export function useCancelInvitation(gym) {
  const invalidate = useInvalidate(gym);
  return useMutation({
    mutationFn: (invitationId) => unwrap(organization.cancelInvitation({ invitationId })),
    onSuccess: invalidate,
  });
}

export function useUpdateMemberRole(gym) {
  const invalidate = useInvalidate(gym);
  return useMutation({
    mutationFn: ({ memberId, role }) =>
      unwrap(organization.updateMemberRole({ memberId, role, organizationId: gym.id })),
    onSuccess: invalidate,
  });
}

export function useRemoveMember(gym) {
  const invalidate = useInvalidate(gym);
  return useMutation({
    mutationFn: (memberId) =>
      unwrap(organization.removeMember({ memberIdOrEmail: memberId, organizationId: gym.id })),
    onSuccess: invalidate,
  });
}
