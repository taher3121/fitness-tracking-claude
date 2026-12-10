import { expect, test } from "@playwright/test";

/**
 * Phase 1 journey: owner signs up → creates gym → invites a trainer →
 * trainer accepts → trainer sees limited navigation → sign out.
 */
const run = Date.now().toString(36);
const PASSWORD = "e2e-pass-12345";
const owner = { name: "Olivia Owner", email: `owner-${run}@e2e.test` };
const trainer = { name: "Tom Trainer", email: `trainer-${run}@e2e.test` };
const gym = { name: `Iron Temple ${run}`, slug: `iron-temple-${run}` };

async function signUp(page, { name, email }) {
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
}

test("owner creates a gym, invites a trainer, trainer joins with limited access", async ({
  browser,
}) => {
  // ── Owner ────────────────────────────────────────────────────────────────
  const ownerContext = await browser.newContext();
  const page = await ownerContext.newPage();

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Run your gym in one place" })).toBeVisible();
  await page.getByRole("link", { name: "Get started" }).click();

  await expect(page).toHaveURL(/\/sign-up/);
  await signUp(page, owner);

  // A new user with no gyms is sent to onboarding.
  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByLabel("Gym name").fill(gym.name);
  await expect(page.getByLabel("Web address")).toHaveValue(gym.slug);
  await page.getByRole("button", { name: "Create gym" }).click();

  await expect(page).toHaveURL(new RegExp(`/g/${gym.slug}/dashboard`));
  await expect(page.getByRole("heading", { name: `Welcome to ${gym.name}` })).toBeVisible();
  await expect(page.getByText(/Trial: \d+ days? left/).first()).toBeVisible();

  const ownerNav = page.getByRole("navigation").first();
  for (const item of ["Dashboard", "Staff", "Settings", "My membership"]) {
    await expect(ownerNav.getByRole("link", { name: item })).toBeVisible();
  }

  // Invite a trainer from the Staff page.
  await ownerNav.getByRole("link", { name: "Staff" }).click();
  await expect(page).toHaveURL(new RegExp(`/g/${gym.slug}/staff`));
  await page.getByRole("button", { name: "Invite someone" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill(trainer.email);
  await dialog.getByLabel("Role").selectOption("trainer");
  await dialog.getByRole("button", { name: "Send invitation" }).click();
  const pendingInvites = page.locator('section[aria-labelledby="invites-heading"]');
  await expect(pendingInvites.getByText(trainer.email)).toBeVisible();

  // The invite email goes to the API console in dev; read the invitation id via the API.
  const gymRes = await page.request.get(`/api/v1/gyms/${gym.slug}`);
  const { gym: gymData } = await gymRes.json();
  const invRes = await page.request.get(
    `/api/auth/organization/list-invitations?organizationId=${gymData.id}`,
  );
  const invitation = (await invRes.json()).find(
    (i) => i.email === trainer.email && i.status === "pending",
  );
  expect(invitation, "pending invitation for the trainer").toBeTruthy();

  // ── Trainer (separate browser session) ───────────────────────────────────
  const trainerContext = await browser.newContext();
  const tPage = await trainerContext.newPage();

  await tPage.goto(`/accept-invitation/${invitation.id}`);
  await expect(
    tPage.getByRole("heading", { name: "You've been invited to join a gym" }),
  ).toBeVisible();
  await tPage.getByRole("link", { name: "Create an account" }).click();
  await signUp(tPage, trainer);

  // Back on the invitation with its details, then accept.
  await expect(tPage.getByRole("heading", { name: `Join ${gym.name}` })).toBeVisible();
  await tPage.getByRole("button", { name: "Accept invitation" }).click();
  await expect(tPage).toHaveURL(new RegExp(`/g/${gym.slug}/dashboard`));
  await expect(tPage.getByText("Your clients and classes at a glance.")).toBeVisible();

  // Limited navigation and no billing info for a trainer.
  const trainerNav = tPage.getByRole("navigation").first();
  await expect(trainerNav.getByRole("link", { name: "Dashboard" })).toBeVisible();
  await expect(trainerNav.getByRole("link", { name: "Staff" })).toHaveCount(0);
  await expect(trainerNav.getByRole("link", { name: "Settings" })).toHaveCount(0);
  await expect(tPage.getByText(/Trial:/)).toHaveCount(0);

  // Opening an owner-only page directly shows "no access".
  await tPage.goto(`/g/${gym.slug}/staff`);
  await expect(
    tPage.getByRole("heading", { name: "You don't have access to this page" }),
  ).toBeVisible();

  // The owner now sees the trainer as a member of staff.
  await page.reload();
  const people = page.locator('section[aria-labelledby="people-heading"]');
  await expect(people.getByText(trainer.name)).toBeVisible();
  await expect(pendingInvites.getByText(trainer.email)).toHaveCount(0);

  // ── Sign out lands on the sign-in page ───────────────────────────────────
  await tPage.goto(`/g/${gym.slug}/dashboard`);
  await tPage.getByRole("button", { name: "Account" }).click();
  await tPage.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(tPage).toHaveURL(/\/sign-in$/);
  await expect(tPage.getByRole("heading", { name: "Sign in" })).toBeVisible();

  await ownerContext.close();
  await trainerContext.close();
});

test("signed-out visitors are sent to sign in and come back afterwards", async ({
  page,
  playwright,
  baseURL,
}) => {
  // Self-contained: create this test's own account through the API (separate cookie jar).
  const visitor = { name: "Vera Visitor", email: `visitor-${run}@e2e.test` };
  const api = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { Origin: baseURL },
  });
  const res = await api.post("/api/auth/sign-up/email", {
    data: { ...visitor, password: PASSWORD },
  });
  expect(res.ok()).toBeTruthy();
  await api.dispose();

  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fonboarding/);

  // Wrong password shows an error.
  await page.getByLabel("Email").fill(visitor.email);
  await page.getByLabel("Password").fill("wrong-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();

  // Correct password → back to the page that was requested.
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByLabel("Gym name")).toBeVisible();
});
