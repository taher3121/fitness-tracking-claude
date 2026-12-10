import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { admin, organization } from "better-auth/plugins";
import { ac, roles } from "./roles.js";
import { createGymRepo } from "../modules/gyms/repo.js";

/**
 * Better Auth instance.
 * - organization plugin: organization = gym, member.role = owner | staff | trainer | member
 * - admin plugin: platform super admin is user.role === "admin"
 */
export function createAuth({ env, db, client, sendEmail }) {
  const gyms = createGymRepo(db);
  const isProd = env.NODE_ENV === "production";

  return betterAuth({
    appName: "GymOS",
    baseURL: env.BETTER_AUTH_URL ?? env.CLIENT_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.CLIENT_URL],
    database: mongodbAdapter(db, { client }),

    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      requireEmailVerification: isProd,
      sendResetPassword: async ({ user, url }) => {
        await sendEmail({
          to: user.email,
          subject: "Reset your password",
          text: `Reset your password: ${url}`,
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        await sendEmail({
          to: user.email,
          subject: "Verify your email",
          text: `Verify your email address: ${url}`,
        });
      },
    },

    plugins: [
      organization({
        ac,
        roles,
        creatorRole: "owner",
        invitationExpiresIn: 7 * 24 * 60 * 60,
        cancelPendingInvitationsOnReInvite: true,
        sendInvitationEmail: async ({ id, email, role, organization: gym, inviter }) => {
          const url = `${env.CLIENT_URL}/accept-invitation/${id}`;
          await sendEmail({
            to: email,
            subject: `You're invited to join ${gym.name}`,
            text: `${inviter.user.name} invited you to join ${gym.name} as ${role}.\nAccept: ${url}`,
          });
        },
        organizationHooks: {
          afterCreateOrganization: async ({ organization: gym }) => {
            await gyms.createMeta(gym.id);
          },
        },
      }),
      admin(),
    ],
  });
}
