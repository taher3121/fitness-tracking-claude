"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Alert, Button, FormField, Input, Select } from "@/components/ui";
import { controlClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  fieldErrors,
  GENDER_OPTIONS,
  memberErrorMessage,
  toFormValues,
  toPayload,
} from "./member-rules";
import { useSaveMember, useTrainers } from "./use-members";

const todayIso = () => new Date().toISOString().slice(0, 10);
const optional = (schema) => z.union([z.literal(""), schema]);

// Mirrors the server's checks (modules/members/schema.js) so most mistakes show instantly.
const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120, "Use at most 120 characters"),
  phone: z.string().trim().max(30, "Use at most 30 characters"),
  email: optional(z.string().trim().email("Enter a valid email address")),
  dob: optional(
    z.iso.date("Enter a valid date").refine((d) => d <= todayIso(), "Can't be in the future"),
  ),
  gender: z.enum(["", "male", "female", "other"]),
  photoUrl: optional(
    z
      .string()
      .trim()
      .url("Enter a full link, starting with https://")
      .refine((u) => /^https?:\/\//i.test(u), "Use an http or https link"),
  ),
  assignedTrainerId: z.string(),
  status: z.enum(["active", "inactive"]),
  joinedAt: optional(z.iso.date("Enter a valid date")),
  notes: z.string().max(2000, "Use at most 2000 characters"),
  emergencyName: z.string().trim().max(120, "Use at most 120 characters"),
  emergencyPhone: z.string().trim().max(30, "Use at most 30 characters"),
  emergencyRelation: z.string().trim().max(60, "Use at most 60 characters"),
});

/**
 * Create or edit a member profile. `member` = the member being edited (omit to create).
 * Calls onSaved(savedMember) after the server accepts it.
 */
export function MemberForm({ gym, member, onSaved, onCancel }) {
  const isNew = !member;
  const save = useSaveMember(gym);
  const trainers = useTrainers(gym);
  const [formError, setFormError] = useState(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema), defaultValues: toFormValues(member) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await save.mutateAsync({
        id: member?.id,
        body: toPayload(values, { isNew }),
      });
      onSaved(saved);
    } catch (err) {
      const fields = fieldErrors(err).filter(([field]) => field in schema.shape);
      fields.forEach(([field, message], i) =>
        setError(field, { message }, { shouldFocus: i === 0 }),
      );
      setFormError(fields.length ? null : memberErrorMessage(err));
    }
  });

  const trainerOptions = [
    { value: "", label: "No trainer" },
    ...(trainers.data ?? []).map((t) => ({
      value: t.id,
      label: t.role === "owner" ? `${t.name} (owner)` : t.name,
    })),
  ];

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-8">
      {formError && <Alert variant="error">{formError}</Alert>}

      <Section title="Personal details">
        <FormField
          label="Full name"
          required
          error={errors.name?.message}
          className="sm:col-span-2"
        >
          <Input autoComplete="off" autoFocus={isNew} {...register("name")} />
        </FormField>
        <FormField label="Phone" error={errors.phone?.message}>
          <Input type="tel" autoComplete="off" {...register("phone")} />
        </FormField>
        <FormField label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="off" {...register("email")} />
        </FormField>
        <FormField label="Date of birth" error={errors.dob?.message}>
          <Input type="date" max={todayIso()} {...register("dob")} />
        </FormField>
        <FormField label="Gender" error={errors.gender?.message}>
          <Select placeholder="Not specified" options={GENDER_OPTIONS} {...register("gender")} />
        </FormField>
      </Section>

      <Section title="At the gym">
        <FormField
          label="Status"
          error={errors.status?.message}
          hint="Inactive members stay in the list but are marked as not currently training."
        >
          <Select
            options={[
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ]}
            {...register("status")}
          />
        </FormField>
        <FormField
          label="Joined on"
          error={errors.joinedAt?.message}
          hint={isNew ? "Leave empty for today." : undefined}
        >
          <Input type="date" {...register("joinedAt")} />
        </FormField>
        <FormField
          label="Assigned trainer"
          error={errors.assignedTrainerId?.message}
          hint={trainers.isError ? "Couldn't load trainers." : undefined}
          className="sm:col-span-2"
        >
          <Select
            options={trainerOptions}
            disabled={trainers.isPending}
            {...register("assignedTrainerId")}
          />
        </FormField>
      </Section>

      <Section title="Emergency contact">
        <FormField label="Name" error={errors.emergencyName?.message}>
          <Input autoComplete="off" {...register("emergencyName")} />
        </FormField>
        <FormField label="Phone" error={errors.emergencyPhone?.message}>
          <Input type="tel" autoComplete="off" {...register("emergencyPhone")} />
        </FormField>
        <FormField label="Relationship" error={errors.emergencyRelation?.message}>
          <Input
            placeholder="e.g. Spouse, parent"
            autoComplete="off"
            {...register("emergencyRelation")}
          />
        </FormField>
      </Section>

      <Section title="Other">
        <FormField
          label="Photo link"
          error={errors.photoUrl?.message}
          hint="A link to a photo (https://...). Photo uploads come later."
          className="sm:col-span-2"
        >
          <Input type="url" placeholder="https://" autoComplete="off" {...register("photoUrl")} />
        </FormField>
        <FormField
          label="Notes"
          error={errors.notes?.message}
          hint="For the gym team: injuries, goals, preferences."
          className="sm:col-span-2"
        >
          <textarea rows={4} className={cn(controlClass, "h-auto")} {...register("notes")} />
        </FormField>
      </Section>

      <div className="flex flex-col-reverse gap-2 border-t border-border pt-6 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          {isNew ? "Add member" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

function Section({ title, children }) {
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-4 text-base font-semibold">{title}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}
