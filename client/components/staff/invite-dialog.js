"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Alert, Button, Dialog, DialogFooter, FormField, Input, Select } from "@/components/ui";
import { ROLE_OPTIONS, staffErrorMessage } from "./staff-rules";
import { useInviteMember } from "./use-staff";

const schema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  role: z.enum(["owner", "staff", "trainer", "member"], { message: "Choose a role" }),
});

const ROLE_HINTS = {
  owner: "Full control, including billing and inviting people.",
  staff: "Front desk: members, payments and check-ins.",
  trainer: "Workout and diet plans, classes and check-ins.",
  member: "A gym customer: sees their own membership and bookings.",
};

/** Owner-only dialog to invite someone by email with a role. */
export function InviteDialog({ gym, open, onOpenChange, onInvited }) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Invite someone"
      description={`They'll get an email with a link to join ${gym.name}.`}
    >
      {/* Dialog mounts its content only while open, so the form resets each time. */}
      <InviteForm gym={gym} onCancel={() => onOpenChange(false)} onInvited={onInvited} />
    </Dialog>
  );
}

function InviteForm({ gym, onCancel, onInvited }) {
  const invite = useInviteMember(gym);
  const [serverError, setServerError] = useState(null);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: "", role: "staff" },
  });
  const role = useWatch({ control, name: "role" });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await invite.mutateAsync(values);
      onInvited?.(values.email);
    } catch (err) {
      setServerError(staffErrorMessage(err));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {serverError && <Alert variant="error">{serverError}</Alert>}
      <FormField label="Email" required error={errors.email?.message}>
        <Input
          type="email"
          autoComplete="off"
          placeholder="name@example.com"
          autoFocus
          {...register("email")}
        />
      </FormField>
      <FormField
        label="Role"
        required
        error={errors.role?.message}
        hint={!errors.role ? ROLE_HINTS[role] : undefined}
      >
        <Select options={ROLE_OPTIONS} {...register("role")} />
      </FormField>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={invite.isPending}>
          Send invitation
        </Button>
      </DialogFooter>
    </form>
  );
}
