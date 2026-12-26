import { globSync, readFileSync } from "node:fs"; import { basename } from "node:path";
import { expect, test } from "vitest";
const files = globSync("src/**/*.{ts,tsx}"), text = (f: string) => readFileSync(f, "utf8"), isClient = (f: string) => /^\s*["']use client["']/.test(text(f));
test("server files only take components from client files, because anything else fails when the page is opened", () => {
  const clients = new Set(files.filter(isClient).map((f) => basename(f).replace(/\.tsx?$/, ""))), bad: string[] = [];
  for (const f of files.filter((f) => !isClient(f))) for (const m of text(f).matchAll(/import (?!type)\{([^}]+)\} from "([^"]+)"/g)) if (/components|^\./.test(m[2]) && clients.has(m[2].split("/").pop()!)) for (const n of m[1].split(",").map((x) => x.trim())) if (!n.startsWith("type ") && !/^[A-Z][a-z]/.test(n)) bad.push(`${f} takes ${n} from ${m[2]}`);
  expect(bad).toEqual([]);
});
test("no server secret is read in browser code", () => { for (const f of files.filter(isClient)) { expect(text(f), f).not.toMatch(/process\.env|from "@\/lib\/(env|db|crypto|auth|payments|sheets)"(?<!import type.*)/); } });
