import { z } from "zod";

/** Money is stored as integer minor units (cents, paisa...): 49.99 is sent as 4999. */
export const MAX_PRICE = 100_000_000;

const blankToNull = (v) => (typeof v === "string" && v.trim() === "" ? null : v);

const fields = {
  name: z.string().trim().min(1, "Name is required").max(80),
  description: z.preprocess(blankToNull, z.string().trim().max(500).nullable().optional()),
  durationDays: z.number().int().min(1).max(3660),
  price: z.number().int("Price must be in minor units (e.g. 4999 for 49.99)").min(0).max(MAX_PRICE),
  // Classes included per membership period. null = not limited.
  classCredits: z.number().int().min(0).max(10_000).nullable().optional(),
  active: z.boolean().optional(),
};

export const createPlanSchema = z.object(fields).strict();

export const updatePlanSchema = z
  .object(fields)
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const listPlansQuery = z.object({
  active: z.enum(["true", "false"]).optional(),
});
