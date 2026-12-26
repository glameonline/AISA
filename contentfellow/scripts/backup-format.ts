// Backup files are encrypted in 1 MiB chunks with AES-256-GCM. Each chunk is numbered and the last one is marked,
// so a changed, reordered or cut-off file is refused instead of being restored.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { Transform } from "node:stream";
const MAGIC = Buffer.from("CFBK1"), SIZE = 1 << 20;
export function backupKey(): Buffer {
  const k = Buffer.from(process.env.BACKUP_KEY ?? "", "base64");
  if (k.length !== 32) throw new Error("Set BACKUP_KEY to 32 random bytes in base64. Make one with: openssl rand -base64 32");
  return k;
}
const nonce = (salt: Buffer, n: number, last: boolean) => { const b = Buffer.alloc(12); salt.copy(b); b.writeUInt32BE(n, 7); b[11] = last ? 1 : 0; return b; };
export function encryptStream(key: Buffer) {
  const salt = randomBytes(7); let buf = Buffer.alloc(0), n = 0, head = false;
  const seal = (d: Buffer, last: boolean) => { const c = createCipheriv("aes-256-gcm", key, nonce(salt, n++, last)), body = Buffer.concat([c.update(d), c.final()]), len = Buffer.alloc(4); len.writeUInt32BE(body.length); return Buffer.concat([len, body, c.getAuthTag()]); };
  return new Transform({
    transform(d: Buffer, _e, done) { if (!head) { this.push(Buffer.concat([MAGIC, salt])); head = true; } buf = Buffer.concat([buf, d]); while (buf.length > SIZE) { this.push(seal(buf.subarray(0, SIZE), false)); buf = buf.subarray(SIZE); } done(); },
    flush(done) { if (!head) this.push(Buffer.concat([MAGIC, salt])); this.push(seal(buf, true)); done(); },
  });
}
export function decryptStream(key: Buffer) {
  let buf = Buffer.alloc(0), salt: Buffer | null = null, n = 0, ended = false;
  const bad = () => new Error("This backup cannot be opened: wrong BACKUP_KEY, or the file is damaged or incomplete.");
  return new Transform({
    transform(d: Buffer, _e, done) {
      try {
        buf = Buffer.concat([buf, d]);
        if (!salt) { if (buf.length < 12) return done(); if (!buf.subarray(0, 5).equals(MAGIC)) throw bad(); salt = Buffer.from(buf.subarray(5, 12)); buf = buf.subarray(12); }
        while (buf.length >= 4) {
          const len = buf.readUInt32BE(0); if (len > SIZE || ended) throw bad(); if (buf.length < 4 + len + 16) break;
          const body = buf.subarray(4, 4 + len), tag = buf.subarray(4 + len, 20 + len); let out: Buffer | null = null;
          for (const last of [false, true]) { try { const c = createDecipheriv("aes-256-gcm", key, nonce(salt, n, last)); c.setAuthTag(tag); out = Buffer.concat([c.update(body), c.final()]); ended = last; break; } catch { /* try as the last chunk */ } }
          if (!out) throw bad(); n++; this.push(out); buf = buf.subarray(20 + len);
        }
        done();
      } catch (e) { done(e as Error); }
    },
    flush(done) { done(ended && !buf.length ? null : bad()); },
  });
}
