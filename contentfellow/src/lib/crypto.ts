import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "./env";

export const sha256 = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const hmac = (key: string, s: string) => createHmac("sha256", key).update(s).digest("hex");
export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
/** IPs are stored only as a keyed hash. */
export const ipHash = (ip: string) => hmac(env.APP_SECRET, "ip:" + ip).slice(0, 32);

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
/** Human-friendly identifier such as BR-7K2M9QXA. */
export function publicId(prefix: string) {
  return prefix + "-" + [...randomBytes(8)].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}

const key = () => Buffer.from(hkdfSync("sha256", env.APP_SECRET, "contentfellow", "field-encryption-v1", 32));
export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return "v1." + Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}
export function decrypt(token: string) {
  const [v, data] = token.split(".");
  if (v !== "v1") throw new Error("unknown key version");
  const b = Buffer.from(data, "base64url");
  const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}

// ---- TOTP (RFC 6238, SHA-1, 6 digits, 30 s) ----
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32(buf: Buffer) {
  let bits = "", out = "";
  for (const b of buf) bits += b.toString(2).padStart(8, "0");
  for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
  return out;
}
function unbase32(s: string) {
  let bits = "";
  for (const c of s) bits += B32.indexOf(c).toString(2).padStart(5, "0");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((x) => parseInt(x, 2)));
}
export const newTotpSecret = () => base32(randomBytes(20));
export function totpAt(secret: string, step: number) {
  const m = Buffer.alloc(8);
  m.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", unbase32(secret)).update(m).digest();
  const o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
export const totpStep = (now = Date.now()) => Math.floor(now / 30_000);
/** Returns the matched time step, or null. The caller stores it so a code cannot be replayed. */
export function verifyTotp(secret: string, code: string, lastStep: number | null, now = Date.now()): number | null {
  const s = totpStep(now);
  for (const step of [s, s - 1, s + 1]) if (step > (lastStep ?? -1) && safeEqual(totpAt(secret, step), code)) return step;
  return null;
}
