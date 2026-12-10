/**
 * Sends email through Resend's HTTP API. Without RESEND_API_KEY (local dev, tests)
 * the message is logged instead, so links such as invitations still work.
 */
export function createMailer(env, { log = console.log } = {}) {
  return async function sendEmail({ to, subject, text, html }) {
    if (!env.RESEND_API_KEY) {
      if (env.NODE_ENV !== "test") log(`[email] to=${to} subject="${subject}"\n${text}`);
      return;
    }
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, text, html }),
    });
    if (!res.ok) throw new Error(`Email send failed: ${res.status} ${await res.text()}`);
  };
}
