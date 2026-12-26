// npm run admin:reset-two-step -- person@example.com   For someone who lost their phone and recovery codes. Check who they are first, in person or by video.
// Their password stays the same, every session ends, and staff must set two-step login up again before they can open Admin.
import { audit } from "../src/lib/audit";
import { closeDb, sys } from "../src/lib/db";
import { enqueue } from "../src/lib/jobs";
const email = process.argv[2];
if (!email?.includes("@")) { console.error("Usage: npm run admin:reset-two-step -- person@example.com"); process.exit(1); }
const [u] = await sys`update users set mfa_secret_enc = null, mfa_enabled_at = null, recovery_hashes = '{}' where email = ${email} and status = 'active' returning id`;
if (!u) { console.error("No active account has that email."); process.exitCode = 1; }
else {
  await sys`update sessions set revoked_at = now() where user_id = ${u.id} and revoked_at is null`;
  await audit("system", null, "two_step.reset", u.id);
  await enqueue("email", { to: email, template: "two_step_reset", subject: "Two-step login was turned off", body: "Two-step login on your ContentFellow account was reset by the site owner and you were logged out everywhere. If you did not ask for this, reply to the ContentFellow team now." });
  console.log("Done. They can log in with their password and must set up two-step login again.");
}
await closeDb();
