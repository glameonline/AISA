// npm run admin:create -- owner@example.com "Full Name"   Prints a one-time password. Two-step login is set up on first login.
import { hashPassword } from "../src/lib/auth";
import { publicId, randomToken } from "../src/lib/crypto";
import { closeDb, sys } from "../src/lib/db";
import { audit } from "../src/lib/audit";
const [email, name = "Owner"] = process.argv.slice(2);
if (!email?.includes("@")) { console.error('Usage: npm run admin:create -- owner@example.com "Full Name"'); process.exit(1); }
const pw = randomToken(15);
const [u] = await sys`insert into users (public_id, email, name, password_hash, email_verified_at, adult_confirmed_at, staff_role) values (${publicId("US")}, ${email}, ${name}, ${await hashPassword(pw)}, now(), now(), 'owner') on conflict (email) do nothing returning id`;
if (!u) console.error("That email already has an account.");
else { await audit("system", null, "admin.created", u.id); console.log(`Owner created.\nEmail: ${email}\nPassword (shown once): ${pw}`); }
await closeDb();
