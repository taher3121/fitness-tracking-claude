"use client";

import { useState } from "react";
import { Alert, Button, Dialog, DialogFooter } from "@/components/ui";
import { ROLE_LABELS, staffErrorMessage } from "./staff-rules";
import { useRemoveMember } from "./use-staff";

/** Confirmation before removing someone from the gym. `member` null = closed. */
export function RemoveMemberDialog({ gym, member, onClose, onRemoved }) {
  return (
    <Dialog
      open={Boolean(member)}
      onOpenChange={(open) => !open && onClose()}
      title="Remove from gym?"
      description={
        member
          ? `${member.user?.name || member.user?.email} (${ROLE_LABELS[member.role] ?? member.role}) will lose access to ${gym.name}. You can invite them again later.`
          : undefined
      }
    >
      {member && <RemoveBody gym={gym} member={member} onClose={onClose} onRemoved={onRemoved} />}
    </Dialog>
  );
}

function RemoveBody({ gym, member, onClose, onRemoved }) {
  const remove = useRemoveMember(gym);
  const [error, setError] = useState(null);

  const confirm = async () => {
    setError(null);
    try {
      await remove.mutateAsync(member.id);
      onRemoved?.(member);
      onClose();
    } catch (err) {
      setError(staffErrorMessage(err));
    }
  };

  return (
    <>
      {error && <Alert variant="error">{error}</Alert>}
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="destructive" onClick={confirm} loading={remove.isPending}>
          Remove
        </Button>
      </DialogFooter>
    </>
  );
}
