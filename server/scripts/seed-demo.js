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
 * Also creates a pending trainer invitation for newcoach@demo.test (no account), and in
 * Iron Temple: 3 membership plans, 26 member profiles (some assigned to Tara Trainer),
 * memberships and a few payments.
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
const users = {};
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
  users[role] = user;
}
const tara = (await users.trainer("GET", "/api/auth/get-session")).user;

// A pending invitation (shown on the Staff page; its link opens the accept-invitation page).
const pending = await owner("POST", "/api/auth/organization/invite-member", {
  email: "newcoach@demo.test",
  role: "trainer",
  organizationId: iron.id,
});

// Member profiles, plans, memberships and payments in Iron Temple.
const G = "/api/v1/gyms/iron-temple";
const plan = async (name, durationDays, price) =>
  (await owner("POST", `${G}/membership-plans`, { name, durationDays, price })).plan;
const monthly = await plan("Monthly", 30, 4999);
const quarterly = await plan("Quarterly", 90, 13499);
await plan("Annual", 365, 49900);

const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const PEOPLE = [
  "Aisha Rahman",
  "Ben Carter",
  "Chloe Martin",
  "Daniel Kim",
  "Elena Petrova",
  "Farhan Ahmed",
  "Grace Liu",
  "Hugo Silva",
  "Isla Murphy",
  "Jamal Brooks",
  "Keiko Tanaka",
  "Liam O'Brien",
  "Maya Patel",
  "Noah Fischer",
  "Olga Ivanova",
  "Priya Nair",
  "Quinn Taylor",
  "Rafael Costa",
  "Sofia Rossi",
  "Tom Becker",
  "Uma Sharma",
  "Victor Hugo",
  "Wen Zhao",
  "Ximena Lopez",
  "Yusuf Demir",
  "Zara Khan",
];
for (const [i, name] of PEOPLE.entries()) {
  const first = name
    .split(" ")[0]
    .toLowerCase()
    .replace(/[^a-z]/g, "");
  const { member: m } = await owner("POST", `${G}/members`, {
    name,
    email: `${first}@example.com`,
    phone: `+1 555 01${String(i).padStart(2, "0")}`,
    gender: i % 3 === 0 ? "male" : i % 3 === 1 ? "female" : null,
    dob: `19${70 + (i % 30)}-0${1 + (i % 9)}-1${i % 9}`,
    joinedAt: day(-20 * i),
    status: i % 7 === 6 ? "inactive" : "active",
    assignedTrainerId: i % 4 === 0 ? tara.id : null,
    emergencyContact: i % 2 ? { name: "Alex " + name.split(" ")[1], relation: "Partner" } : null,
    notes: i === 0 ? "Recovering from a knee injury: no deep squats until March." : null,
  });
  if (i % 7 === 6) continue;
  const p = i % 3 === 0 ? quarterly : monthly;
  const { membership } = await owner("POST", `${G}/members/${m.id}/memberships`, {
    planId: p.id,
    startDate: day(-((i * 9) % 80)),
  });
  if (i % 2 === 0) {
    await owner("POST", `${G}/members/${m.id}/payments`, {
      amount: membership.amount,
      method: i % 4 === 0 ? "card" : "cash",
      membershipId: membership.id,
    });
  } else if (i % 5 === 0) {
    await owner("POST", `${G}/members/${m.id}/payments`, {
      amount: Math.round(membership.amount / 2),
      method: "mobile",
      membershipId: membership.id,
    });
  }
}

console.log("Demo data ready. Accounts are listed at the top of this file.");
console.log(`Pending invitation link: ${WEB}/accept-invitation/${pending.id}`);
