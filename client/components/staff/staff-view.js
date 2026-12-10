"use client";

import { useMemo, useState } from "react";
import { Search, UserPlus } from "lucide-react";
import { Alert, Button, Input, Select } from "@/components/ui";
import { useCurrentGym } from "@/components/shell/gym-context";
import { RequireCapability } from "@/components/shell/no-access";
import { useSession } from "@/lib/auth-client";
import { InviteDialog } from "./invite-dialog";
import { InvitationsList } from "./invitations-list";
import { MembersList } from "./members-list";
import { RemoveMemberDialog } from "./remove-member-dialog";
import { countOwners, filterMembers, pendingInvitations, ROLE_OPTIONS } from "./staff-rules";
import { useStaffInvitations, useStaffMembers } from "./use-staff";

/** Staff & invitations page (owner only: capability "gym:manage"). */
export function StaffView() {
  return (
    <RequireCapability capability="gym:manage">
      <StaffContent />
    </RequireCapability>
  );
}

function StaffContent() {
  const { gym } = useCurrentGym();
  const { data: session } = useSession();
  const membersQuery = useStaffMembers(gym);
  const invitationsQuery = useStaffInvitations(gym);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [notice, setNotice] = useState(null);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");

  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);
  const visibleMembers = useMemo(
    () => filterMembers(members, { query, role }),
    [members, query, role],
  );
  const invitations = useMemo(
    () => pendingInvitations(invitationsQuery.data ?? []),
    [invitationsQuery.data],
  );

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Staff & members</h1>
          <p className="text-sm text-muted-foreground">
            Invite people to {gym.name} and choose what each person can do.
          </p>
        </div>
        <Button onClick={() => setInviteOpen(true)}>
          <UserPlus className="size-4" aria-hidden />
          Invite someone
        </Button>
      </header>

      {notice && (
        <Alert variant="success" className="items-start">
          <div className="flex items-start justify-between gap-4">
            <span>{notice}</span>
            <button
              type="button"
              className="text-sm font-medium underline-offset-2 hover:underline"
              onClick={() => setNotice(null)}
            >
              Dismiss
            </button>
          </div>
        </Alert>
      )}

      <section aria-labelledby="people-heading" className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="people-heading" className="text-lg font-semibold">
            People{" "}
            {membersQuery.isSuccess && (
              <span className="text-sm font-normal text-muted-foreground">({members.length})</span>
            )}
          </h2>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                placeholder="Search name or email"
                aria-label="Search people"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select
              aria-label="Filter by role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              options={[{ value: "", label: "All roles" }, ...ROLE_OPTIONS]}
              className="sm:w-40"
            />
          </div>
        </div>

        {membersQuery.isPending ? (
          <ListSkeleton rows={3} />
        ) : membersQuery.isError ? (
          <LoadError what="people" onRetry={() => membersQuery.refetch()} />
        ) : visibleMembers.length === 0 ? (
          <EmptyState>
            {members.length === 0
              ? "No one has joined yet. Invite your staff, trainers and members."
              : "No one matches your search."}
          </EmptyState>
        ) : (
          <MembersList
            gym={gym}
            members={visibleMembers}
            currentUserId={session?.user?.id}
            ownerCount={countOwners(members)}
            onRemove={setRemoving}
          />
        )}
      </section>

      <section aria-labelledby="invites-heading" className="flex flex-col gap-4">
        <h2 id="invites-heading" className="text-lg font-semibold">
          Pending invitations{" "}
          {invitationsQuery.isSuccess && (
            <span className="text-sm font-normal text-muted-foreground">
              ({invitations.length})
            </span>
          )}
        </h2>
        {invitationsQuery.isPending ? (
          <ListSkeleton rows={1} />
        ) : invitationsQuery.isError ? (
          <LoadError what="invitations" onRetry={() => invitationsQuery.refetch()} />
        ) : invitations.length === 0 ? (
          <EmptyState>No pending invitations.</EmptyState>
        ) : (
          <InvitationsList gym={gym} invitations={invitations} onNotice={setNotice} />
        )}
      </section>

      <InviteDialog
        gym={gym}
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onInvited={(email) => {
          setInviteOpen(false);
          setNotice(`Invitation sent to ${email}.`);
        }}
      />
      <RemoveMemberDialog
        gym={gym}
        member={removing}
        onClose={() => setRemoving(null)}
        onRemoved={(m) => setNotice(`${m.user?.name || m.user?.email} was removed from the gym.`)}
      />
    </div>
  );
}

function ListSkeleton({ rows }) {
  return (
    <div
      className="flex flex-col divide-y divide-border rounded-lg border border-border bg-background"
      aria-busy="true"
      aria-label="Loading"
    >
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <span className="size-9 animate-pulse rounded-full bg-muted" />
          <div className="flex flex-1 flex-col gap-2">
            <span className="h-3 w-40 animate-pulse rounded bg-muted" />
            <span className="h-3 w-56 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ children }) {
  return (
    <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

function LoadError({ what, onRetry }) {
  return (
    <Alert variant="error" title={`Couldn't load ${what}`}>
      <Button variant="outline" size="sm" className="mt-2" onClick={onRetry}>
        Try again
      </Button>
    </Alert>
  );
}
