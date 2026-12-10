import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createGym, setupTestApp, signUp } from "./helpers/app.js";

describe("staff and member invitations", () => {
  let ctx, owner, gym;

  beforeAll(async () => {
    ctx = await setupTestApp();
    owner = await signUp(ctx.app, { name: "Olivia Owner", email: "owner@a.test" });
    gym = await createGym(owner.api, { name: "Iron Temple", slug: "iron-temple" });
  });
  afterAll(async () => {
    await ctx.teardown();
  });

  const invite = (api, email, role) =>
    api.post("/api/auth/organization/invite-member", { email, role, organizationId: gym.id });

  it("owner invites a trainer, who accepts and gets the trainer role", async () => {
    const res = await invite(owner.api, "tom@a.test", "trainer");
    expect(res.status).toBe(200);

    const mail = ctx.outbox.find((m) => m.to === "tom@a.test");
    expect(mail.subject).toContain("Iron Temple");
    const invitationId = mail.text.match(/accept-invitation\/(\w+)/)[1];

    const tom = await signUp(ctx.app, { name: "Tom Trainer", email: "tom@a.test" });
    const accept = await tom.api.post("/api/auth/organization/accept-invitation", {
      invitationId,
    });
    expect(accept.status).toBe(200);

    const gyms = await tom.api.get("/api/v1/me/gyms");
    expect(gyms.body.gyms).toMatchObject([{ slug: "iron-temple", role: "trainer" }]);

    const detail = await tom.api.get("/api/v1/gyms/iron-temple");
    expect(detail.body.membership.capabilities).toContain("plans:manage");
    expect(detail.body.membership.capabilities).not.toContain("gym:manage");
  });

  it("a trainer cannot invite people", async () => {
    const tom = await signUpAndJoin("tina@a.test", "trainer");
    const res = await invite(tom.api, "someone@a.test", "member");
    expect(res.status).toBe(403);
  });

  it("an invitation cannot be accepted by a different email", async () => {
    await invite(owner.api, "sara@a.test", "staff");
    const mail = ctx.outbox.find((m) => m.to === "sara@a.test");
    const invitationId = mail.text.match(/accept-invitation\/(\w+)/)[1];

    const mallory = await signUp(ctx.app, { name: "Mallory", email: "mallory@x.test" });
    const res = await mallory.api.post("/api/auth/organization/accept-invitation", {
      invitationId,
    });
    expect(res.status).toBeGreaterThanOrEqual(400);
    const gyms = await mallory.api.get("/api/v1/me/gyms");
    expect(gyms.body.gyms).toEqual([]);
  });

  it("one account can belong to several gyms with different roles", async () => {
    const other = await signUp(ctx.app, { name: "Other Owner", email: "other@b.test" });
    const gymB = await createGym(other.api, { name: "Beach Body", slug: "beach-body" });
    await other.api.post("/api/auth/organization/invite-member", {
      email: "owner@a.test",
      role: "member",
      organizationId: gymB.id,
    });
    const mail = ctx.outbox.find((m) => m.to === "owner@a.test");
    const invitationId = mail.text.match(/accept-invitation\/(\w+)/)[1];
    await owner.api.post("/api/auth/organization/accept-invitation", { invitationId });

    const res = await owner.api.get("/api/v1/me/gyms");
    expect(res.body.gyms.map((g) => [g.slug, g.role])).toEqual([
      ["beach-body", "member"],
      ["iron-temple", "owner"],
    ]);
  });

  async function signUpAndJoin(email, role) {
    await invite(owner.api, email, role);
    const mail = ctx.outbox.find((m) => m.to === email);
    const invitationId = mail.text.match(/accept-invitation\/(\w+)/)[1];
    const user = await signUp(ctx.app, { name: email, email });
    await user.api.post("/api/auth/organization/accept-invitation", { invitationId });
    return user;
  }
});
