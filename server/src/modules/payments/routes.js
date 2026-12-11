import { Router } from "express";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { nextSequence } from "../../lib/counters.js";
import { addDays, formatDay, startOfDayIn } from "../../lib/dates.js";
import { parseObjectId } from "../../lib/ids.js";
import { requirePermission } from "../../middleware/gym.js";
import { validate } from "../../middleware/validate.js";
import { createMemberRepo } from "../members/repo.js";
import { memberScopeFor } from "../members/scope.js";
import { createMembershipRepo } from "../memberships/repo.js";
import { createPaymentRepo, toPaymentDto } from "./repo.js";
import { listPaymentsQuery, recordPaymentSchema } from "./schema.js";
import { computeDues, formatReceiptNo, receiptPrefix } from "./service.js";

/**
 * Payments are append-only records of money received.
 *   POST /members/:memberId/payments   payments:write  record a payment (gets a receipt no.)
 *   GET  /members/:memberId/dues       payments:read   amount − payments, per membership
 *   GET  /payments                     payments:read   ?memberId&method&from&to&page&limit
 *   GET  /payments/:id                 payments:read   receipt view (member, plan, staff)
 * Date filters are gym-local calendar days (gyms_meta.timezone).
 */
export function createPaymentRoutes({ db, gyms }) {
  const payments = createPaymentRepo(db);
  const members = createMemberRepo(db);
  const memberships = createMembershipRepo(db);
  const users = db.collection("user");

  const idParam = (req, name, label) => {
    const id = parseObjectId(req.params[name]);
    if (!id) throw notFound(`${label} not found`);
    return id;
  };

  async function visibleMember(req, memberId) {
    const member = await members.findById(req.gym.id, memberId, memberScopeFor(req));
    if (!member) throw notFound("Member not found");
    return member;
  }

  /** The membership a payment is for: same gym, same member, not canceled, not overpaid. */
  async function payableMembership(req, member, membershipId, amount) {
    const m = await memberships.findById(req.gym.id, parseObjectId(membershipId));
    if (!m || !m.memberId.equals(member._id)) {
      throw badRequest("Membership not found for this member", { field: "membershipId" });
    }
    if (m.status === "canceled") throw conflict("This membership is canceled");
    const due = m.amount - (await payments.paidForMembership(req.gym.id, m._id));
    if (amount > due) {
      throw badRequest(`Amount is more than the ${due} still due on this membership`, {
        field: "amount",
        due,
      });
    }
    return m;
  }

  const memberRouter = Router({ mergeParams: true });

  memberRouter.post(
    "/payments",
    requirePermission("payments:write"),
    validate(recordPaymentSchema),
    async (req, res) => {
      const member = await visibleMember(req, idParam(req, "memberId", "Member"));
      const body = req.body;
      const membership = body.membershipId
        ? await payableMembership(req, member, body.membershipId, body.amount)
        : null;

      const counter = await nextSequence(db, req.gym.id, "receipt", {
        prefix: receiptPrefix(req.gym.name, req.gym.slug),
      });
      const now = new Date();
      const doc = await payments.insert({
        gymId: req.gym.id,
        memberId: member._id,
        membershipId: membership?._id ?? null,
        amount: body.amount,
        method: body.method,
        paidAt: body.paidAt ?? now,
        reference: body.reference ?? null,
        notes: body.notes ?? null,
        receiptNo: formatReceiptNo(counter.prefix, counter.seq),
        receivedBy: parseObjectId(req.user.id),
        createdAt: now,
      });
      res.status(201).json({ payment: toPaymentDto(doc) });
    },
  );

  memberRouter.get("/dues", requirePermission("payments:read"), async (req, res) => {
    const member = await visibleMember(req, idParam(req, "memberId", "Member"));
    const [list, paid] = await Promise.all([
      memberships.listForMember(req.gym.id, member._id),
      payments.paidByMembership(req.gym.id, member._id),
    ]);
    const { items, totalDue } = computeDues(list, paid);
    res.json({
      memberId: member._id.toHexString(),
      totalDue,
      memberships: items.map(({ membership: m, paid: p, due }) => ({
        membershipId: m._id.toHexString(),
        planName: m.planName,
        startDate: formatDay(m.startDate),
        endDate: formatDay(m.endDate),
        canceled: m.status === "canceled",
        amount: m.amount,
        paid: p,
        due,
      })),
    });
  });

  const router = Router({ mergeParams: true });

  router.get(
    "/",
    requirePermission("payments:read"),
    validate(listPaymentsQuery, "query"),
    async (req, res) => {
      const q = req.validatedQuery;
      const timezone = (await gyms.findMeta(req.gym.id))?.timezone;
      const { items, total, totalAmount } = await payments.list(req.gym.id, {
        ...q,
        paidFrom: q.from && startOfDayIn(q.from, timezone),
        paidBefore: q.to && startOfDayIn(addDays(q.to, 1), timezone),
      });
      res.json({
        payments: items.map(toPaymentDto),
        page: q.page,
        limit: q.limit,
        total,
        totalPages: Math.ceil(total / q.limit),
        totalAmount,
      });
    },
  );

  router.get("/:id", requirePermission("payments:read"), async (req, res) => {
    const payment = await payments.findById(req.gym.id, idParam(req, "id", "Payment"));
    if (!payment) throw notFound("Payment not found");
    const [member, membership, staff, meta] = await Promise.all([
      members.findById(req.gym.id, payment.memberId),
      payment.membershipId ? memberships.findById(req.gym.id, payment.membershipId) : null,
      users.findOne({ _id: payment.receivedBy }, { projection: { name: 1 } }),
      gyms.findMeta(req.gym.id),
    ]);
    res.json({
      payment: toPaymentDto(payment),
      currency: meta?.currency ?? "USD",
      gym: { name: req.gym.name, logo: req.gym.logo },
      member: member && {
        id: member._id.toHexString(),
        name: member.name,
        phone: member.phone ?? null,
        email: member.email ?? null,
      },
      membership: membership && {
        id: membership._id.toHexString(),
        planName: membership.planName,
        startDate: formatDay(membership.startDate),
        endDate: formatDay(membership.endDate),
        amount: membership.amount,
      },
      receivedBy: { id: payment.receivedBy.toHexString(), name: staff?.name ?? null },
    });
  });

  return { memberRouter, router };
}
