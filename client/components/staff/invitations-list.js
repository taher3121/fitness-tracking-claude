"use client";

import { useState } from "react";
import { Mail, RotateCw, X } from "lucide-react";
import { Alert, Badge, Button } from "@/components/ui";
import { formatDate, ROLE_LABELS, staffErrorMessage } from "./staff-rules";
import { useCancelInvitation, useInviteMember } from "./use-staff";

/** Pending invitations with Resend / Cancel. `invitations` come from pendingInvitations(). */
export function InvitationsList({ gym, invitations, onNotice }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-background">
      {invitations.map((inv) => (
        <InvitationRow key={inv.id} gym={gym} invitation={inv} onNotice={onNotice} />
      ))}
    </ul>
  );
}

function InvitationRow({ gym, invitation, onNotice }) {
  const resend = useInviteMember(gym);
  const cancel = useCancelInvitation(gym);
  const [error, setError] = useState(null);
  const busy = resend.isPending || cancel.isPending;

  const run = async (action, notice) => {
    setError(null);
    try {
      await action();
      onNotice?.(notice);
    } catch (err) {
      setError(staffErrorMessage(err));
    }
  };

  return (
    <li className="flex flex-col gap-3 px-4 py-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted"
            aria-hidden
          >
            <Mail className="size-4 text-muted-foreground" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{invitation.email}</p>
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>{ROLE_LABELS[invitation.role] ?? invitation.role}</span>
              <span aria-hidden>·</span>
              {invitation.expired ? (
                <Badge variant="warning">Expired</Badge>
              ) : (
                <span>Expires {formatDate(invitation.expiresAt)}</span>
              )}
            </p>
          </div>
        </div>
        <div className="flex gap-2 sm:shrink-0">
          <Button
            variant="outline"
            size="sm"
            loading={resend.isPending}
            disabled={busy}
            onClick={() =>
              run(
                () =>
                  resend.mutateAsync({
                    email: invitation.email,
                    role: invitation.role,
                    resend: true,
                  }),
                `Invitation re-sent to ${invitation.email}.`,
              )
            }
          >
            {!resend.isPending && <RotateCw className="size-3.5" aria-hidden />}
            Resend
          </Button>
          <Button
            variant="ghost"
            size="sm"
            loading={cancel.isPending}
            disabled={busy}
            onClick={() =>
              run(
                () => cancel.mutateAsync(invitation.id),
                `Invitation to ${invitation.email} cancelled.`,
              )
            }
            aria-label={`Cancel invitation to ${invitation.email}`}
          >
            {!cancel.isPending && <X className="size-3.5" aria-hidden />}
            Cancel
          </Button>
        </div>
      </div>
      {error && <Alert variant="error">{error}</Alert>}
    </li>
  );
}
