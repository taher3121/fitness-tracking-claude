import { z } from "zod";
import { parseDay } from "../../lib/dates.js";
import { MAX_PRICE } from "../membership-plans/schema.js";

const objectId = (msg) => z.string().regex(/^[a-f\d]{24}$/i, msg);
const day = z.iso.date().transform(parseDay);
const notes = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z.string().trim().max(500).nullable().optional(),
);
// What the member is charged for this period, in minor units. Defaults to the plan price;
// set it to record a discount.
const amount = z.number().int("Amount must be in minor units").min(0).max(MAX_PRICE).optional();

export const assignSchema = z
  .object({
    planId: objectId("Invalid plan id"),
    startDate: day.optional(), // default: today in the gym's timezone
    amount,
    notes,
  })
  .strict();

export const renewSchema = z
  .object({
    planId: objectId("Invalid plan id").optional(), // default: same plan
    amount,
    notes,
  })
  .strict();

export const cancelSchema = z.object({ reason: notes }).strict();

export const emptySchema = z.object({}).strict();
