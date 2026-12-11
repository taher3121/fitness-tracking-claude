import { z } from "zod";

const OBJECT_ID = /^[a-f\d]{24}$/i;

/** "" and whitespace-only become null, so a form can clear a field by emptying it. */
const blankToNull = (v) => (typeof v === "string" && v.trim() === "" ? null : v);

const text = (max) => z.preprocess(blankToNull, z.string().trim().max(max).nullable().optional());

const isoDay = z.iso.date().transform((s) => new Date(`${s}T00:00:00.000Z`));

const fields = {
  name: z.string().trim().min(1, "Name is required").max(120),
  phone: text(30),
  email: z.preprocess(
    (v) => (typeof v === "string" ? v.trim().toLowerCase() || null : v),
    z.email().max(254).nullable().optional(),
  ),
  dob: z.preprocess(
    blankToNull,
    isoDay
      .refine((d) => d <= new Date(), "Date of birth cannot be in the future")
      .nullable()
      .optional(),
  ),
  gender: z.preprocess(blankToNull, z.enum(["male", "female", "other"]).nullable().optional()),
  emergencyContact: z
    .object({ name: text(120), phone: text(30), relation: text(60) })
    .strict()
    .nullable()
    .optional(),
  photoUrl: z.preprocess(
    blankToNull,
    z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .nullable()
      .optional(),
  ),
  assignedTrainerId: z.preprocess(
    blankToNull,
    z.string().regex(OBJECT_ID, "Invalid trainer id").nullable().optional(),
  ),
  // "archived" is set only by the archive endpoint.
  status: z.enum(["active", "inactive"]).optional(),
  joinedAt: isoDay.optional(),
  notes: text(2000),
};

export const createMemberSchema = z.object(fields).strict();

export const updateMemberSchema = z
  .object(fields)
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const listMembersQuery = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
  trainerId: z.string().regex(OBJECT_ID, "Invalid trainer id").optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
