"use client";

import { useId, useState } from "react";
import { Lock, Trash2 } from "lucide-react";
import { Alert, Badge, Button, Select } from "@/components/ui";
import {
  formatDate,
  memberLockReason,
  ROLE_BADGE,
  ROLE_LABELS,
  ROLE_OPTIONS,
  staffErrorMessage,
} from "./staff-rules";
import { useUpdateMemberRole } from "./use-staff";

const GRID = "md:grid md:grid-cols-[minmax(0,2fr)_9rem_8rem_2.5rem] md:items-center md:gap-4";

/**
 * People in the gym. One list for all widths: a stacked card per person on mobile,
 * table-like columns from md up.
 */
export function MembersList({ gym, members, currentUserId, ownerCount, onRemove }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-background">
      <div
        className={`hidden border-b border-border bg-muted/50 px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground ${GRID}`}
        aria-hidden
      >
        <span>Person</span>
        <span>Role</span>
        <span>Joined</span>
        <span />
      </div>
      <ul className="divide-y divide-border">
        {members.map((member) => (
          <MemberRow
            key={member.id}
            gym={gym}
            member={member}
            lockReason={memberLockReason(member, { currentUserId, ownerCount })}
            isYou={member.userId === currentUserId}
            onRemove={onRemove}
          />
        ))}
      </ul>
    </div>
  );
}

function MemberRow({ gym, member, lockReason, isYou, onRemove }) {
  const updateRole = useUpdateMemberRole(gym);
  const [error, setError] = useState(null);
  const selectId = useId();
  const reasonId = useId();
  const name = member.user?.name || member.user?.email || "Unknown";

  const changeRole = async (role) => {
    if (role === member.role) return;
    setError(null);
    try {
      await updateRole.mutateAsync({ memberId: member.id, role });
    } catch (err) {
      setError(staffErrorMessage(err));
    }
  };

  return (
    <li className="flex flex-col gap-3 px-4 py-3">
      <div className={`flex flex-col gap-3 ${GRID}`}>
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-hover"
            aria-hidden
          >
            {name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">
              {name}
              {isYou && <span className="ml-1.5 text-muted-foreground">(you)</span>}
            </p>
            <p className="truncate text-sm text-muted-foreground">{member.user?.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor={selectId} className="w-16 text-xs text-muted-foreground md:sr-only">
            Role
          </label>
          {lockReason ? (
            <span className="flex items-center gap-1.5" title={lockReason}>
              <Badge variant={ROLE_BADGE[member.role] ?? "neutral"}>
                {ROLE_LABELS[member.role] ?? member.role}
              </Badge>
              <Lock className="size-3.5 text-muted-foreground" aria-hidden />
              <span id={reasonId} className="sr-only">
                {lockReason}
              </span>
            </span>
          ) : (
            <Select
              id={selectId}
              aria-label={`Role for ${name}`}
              value={member.role}
              disabled={updateRole.isPending}
              onChange={(e) => changeRole(e.target.value)}
              options={ROLE_OPTIONS}
              className="h-9 md:w-36"
            />
          )}
        </div>

        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="w-16 text-xs md:hidden">Joined</span>
          {formatDate(member.createdAt)}
        </p>

        <div className="md:justify-self-end">
          <Button
            variant="ghost"
            size="icon"
            className="size-9 text-muted-foreground hover:text-red-700"
            onClick={() => onRemove(member)}
            disabled={Boolean(lockReason)}
            aria-label={`Remove ${name}`}
            aria-describedby={lockReason ? reasonId : undefined}
            title={lockReason ?? `Remove ${name}`}
          >
            <Trash2 className="size-4" aria-hidden />
          </Button>
        </div>
      </div>
      {lockReason && <p className="text-xs text-muted-foreground md:hidden">{lockReason}</p>}
      {error && <Alert variant="error">{error}</Alert>}
    </li>
  );
}
