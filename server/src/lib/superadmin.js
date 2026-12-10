/**
 * Platform super admin = Better Auth admin plugin role "admin" on the `user` document.
 * Better Auth stores emails lowercased, so lookups lowercase the input.
 */
export async function setPlatformRole(db, email, role) {
  if (!email || typeof email !== "string") throw new Error("An email address is required");
  const normalized = email.trim().toLowerCase();
  const users = db.collection("user");

  const user = await users.findOne({ email: normalized });
  if (!user) throw new Error(`No user found with email ${normalized}. Sign up first.`);

  const changed = user.role !== role;
  if (changed) await users.updateOne({ _id: user._id }, { $set: { role, updatedAt: new Date() } });
  return { email: normalized, role, changed };
}

export const promoteToSuperAdmin = (db, email) => setPlatformRole(db, email, "admin");
export const demoteSuperAdmin = (db, email) => setPlatformRole(db, email, "user");
