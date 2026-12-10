/**
 * Seeds demo data through the API, for local previews of the UI.
 * Run it only against the throwaway in-memory API (scripts/dev-memory.js), never Atlas.
 *
 *   node scripts/seed-demo.js [webOrigin]     (default http://localhost:3000)
 *
 * Demo accounts (local test values only):
 *   owner@demo.test  / demo-pass-123  owner of "Iron Temple" and "Beach Body"
 *   member@demo.test / demo-pass-123  member of "Iron Temple"
 *   staff@demo.test  / demo-pass-123  staff of "Iron Temple"
 *   trainer@demo.test / demo-pass-123 trainer of "Iron Temple"
 * Also creates a pending trainer invitation for newcoach@demo.test (no account).
 */
const WEB = process.argv[2] ?? "http://localhost:3000";
const PASSWORD = "demo-pass-123";

function client() {
  let cookie = "";
  return async (method, path, body) => {
    const res = await fetch(WEB + path, {
      method,
      headers: {
        Origin: WEB,
        "Content-Type": "application/json",
        ...(cookie && { Cookie: cookie }),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    if (set) cookie = set;
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${JSON.stringify(json)}`);
    return json;
  };
}

const owner = client();
const member = client();

await owner("POST", "/api/auth/sign-up/email", {
  name: "Olivia Owner",
  email: "owner@demo.test",
  password: PASSWORD,
});
const iron = await owner("POST", "/api/auth/organization/create", {
  name: "Iron Temple",
  slug: "iron-temple",
});
await owner("POST", "/api/auth/organization/create", { name: "Beach Body", slug: "beach-body" });

await member("POST", "/api/auth/sign-up/email", {
  name: "Max Member",
  email: "member@demo.test",
  password: PASSWORD,
});
const invite = await owner("POST", "/api/auth/organization/invite-member", {
  email: "member@demo.test",
  role: "member",
  organizationId: iron.id,
});
await member("POST", "/api/auth/organization/accept-invitation", { invitationId: invite.id });

// Staff and trainer, so every role has a demo account.
for (const [name, email, role] of [
  ["Sam Staff", "staff@demo.test", "staff"],
  ["Tara Trainer", "trainer@demo.test", "trainer"],
]) {
  const user = client();
  await user("POST", "/api/auth/sign-up/email", { name, email, password: PASSWORD });
  const inv = await owner("POST", "/api/auth/organization/invite-member", {
    email,
    role,
    organizationId: iron.id,
  });
  await user("POST", "/api/auth/organization/accept-invitation", { invitationId: inv.id });
}

// A pending invitation (shown on the Staff page; its link opens the accept-invitation page).
const pending = await owner("POST", "/api/auth/organization/invite-member", {
  email: "newcoach@demo.test",
  role: "trainer",
  organizationId: iron.id,
});

console.log("Demo data ready. Accounts are listed at the top of this file.");
console.log(`Pending invitation link: ${WEB}/accept-invitation/${pending.id}`);
