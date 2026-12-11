import { z } from "zod";
import { parseDay } from "../../lib/dates.js";
import { MAX_PRICE } from "../membership-plans/schema.js";

export const PAYMENT_METHODS = ["cash", "card", "bank", "mobile"];

const objectId = (msg) => z.string().regex(/^[a-f\d]{24}$/i, msg);
const optionalText = (max) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().trim().max(max).nullable().optional(),
  );
// Allow a little clock drift between the browser and the server.
const NOT_FUTURE_GRACE_MS = 5 * 60 * 1000;

export const recordPaymentSchema = z
  .object({
    amount: z
      .number()
      .int("Amount must be in minor units (e.g. 4999 for 49.99)")
      .min(1)
      .max(MAX_PRICE),
    method: z.enum(PAYMENT_METHODS),
    membershipId: objectId("Invalid membership id").nullable().optional(),
    // When the money was received. Default: now. Back-dating is allowed, the future is not.
    paidAt: z.iso
      .datetime({ offset: true })
      .transform((s) => new Date(s))
      .refine((d) => d.getTime() <= Date.now() + NOT_FUTURE_GRACE_MS, "paidAt is in the future")
      .optional(),
    reference: optionalText(100), // card slip, bank or mobile transaction id
    notes: optionalText(500),
  })
  .strict();

const day = z.iso.date().transform(parseDay);

export const listPaymentsQuery = z
  .object({
    memberId: objectId("Invalid member id").optional(),
    method: z.enum(PAYMENT_METHODS).optional(),
    from: day.optional(), // inclusive, gym-local calendar days
    to: day.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    message: "from must not be after to",
    path: ["from"],
  });
