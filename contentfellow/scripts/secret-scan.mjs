// npm run scan:secrets   Fails when a tracked file, or any earlier version of one, holds something that looks like a real credential.
import { execFileSync } from "node:child_process";
const RULES = { "private key": /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----\s*[A-Za-z0-9+/=\\]{20}/, "Stripe key": /\b[sr]k_live_[A-Za-z0-9]{16,}|\bwhsec_[A-Za-z0-9]{24,}/, "Google key": /\bAIza[0-9A-Za-z_-]{35}\b/, "Google service account": /"private_key_id"\s*:\s*"[0-9a-f]{20,}/, "Anthropic key": /\bsk-ant-[A-Za-z0-9_-]{24,}/, "OpenAI key": /\bsk-(?:proj-)?[A-Za-z0-9]{32,}/, "AWS key": /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/, "GitHub token": /\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}/, "Resend key": /\bre_[A-Za-z0-9]{8}_[A-Za-z0-9]{20,}/, "Slack token": /\bxox[abprs]-[A-Za-z0-9-]{20,}/, "database address with password": /postgres(?:ql)?:\/\/[^\s:"'`$]+:(?!cf_(?:owner|app|system)_dev|\$|\{|CHANGE|<|replace)[^\s@"'`$]{6,}@/i, "ContentFellow management token": /\bcfm_(?!x{8})[A-Za-z0-9_-]{32,}/ };
const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 1 << 30 }), found = [];
const scan = (text, where) => { for (const [n, re] of Object.entries(RULES)) if (re.test(text)) found.push(`${n} in ${where}`); };
let where = ""; // the value itself is never printed
for (const line of git("log", "-p", "--no-color", "--no-textconv", "--format=commit %h", "--", ".").split("\n")) { if (line.startsWith("commit ")) where = line; else if (line.startsWith("+++ b/")) where = where.split(" file ")[0] + " file " + line.slice(6); else if (line.startsWith("+")) scan(line, where); }
for (const f of git("ls-files").trim().split("\n")) if (/(^|\/)\.env($|\.(?!example))|\.(pem|p12|key|dump|sql\.gz|enc)$/.test(f)) found.push(`file that must not be tracked: ${f}`);
if (found.length) { console.error([...new Set(found)].join("\n")); process.exit(1); }
console.log("No credentials found in tracked files or their history.");
