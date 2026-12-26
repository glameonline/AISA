import { unzipSync } from "fflate";
import { bad } from "./errors";
const MAX_ROWS = 5000, MAX_COLS = 60, MAX_CELL = 2000;

export function parseCsv(text: string): string[][] {
  const s = text.replace(/^\uFEFF/, ""), first = s.slice(0, s.indexOf("\n") + 1 || undefined);
  const sep = [",", ";", "\t"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows: string[][] = []; let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && cell === "") q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((x) => x.trim())) rows.push(row); row = []; if (rows.length > MAX_ROWS + 1) throw bad(`Import at most ${MAX_ROWS} rows at a time.`); }
    else cell += c;
  }
  row.push(cell); if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}
const unxml = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, "&");
const texts = (x: string) => [...x.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => unxml(m[1])).join("");

/** First worksheet of an .xlsx file. Values only: formulas and macros are never evaluated. Sizes are capped before unpacking. */
export function parseXlsx(buf: Uint8Array): string[][] {
  let total = 0, files: Record<string, Uint8Array>;
  try {
    files = unzipSync(buf, { filter: (f) => { if (!/^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(f.name)) return false; total += f.originalSize; if (total > 60_000_000) throw new Error("big"); return true; } });
  } catch { throw bad("We could not read that Excel file. Save it as .xlsx or .csv and try again."); }
  const dec = new TextDecoder(), name = Object.keys(files).filter((n) => n.includes("worksheets")).sort((a, b) => a.length - b.length || a.localeCompare(b))[0];
  if (!name) throw bad("That Excel file has no worksheet.");
  const shared = files["xl/sharedStrings.xml"] ? [...dec.decode(files["xl/sharedStrings.xml"]).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1])) : [];
  const rows: string[][] = [];
  for (const r of dec.decode(files[name]).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const c of r[1].matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = c[1].match(/r="([A-Z]+)\d+"/)?.[1], type = c[1].match(/t="(\w+)"/)?.[1], inner = c[2] ?? "";
      const at = ref ? [...ref].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1 : row.length;
      if (at >= MAX_COLS) continue;
      const v = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "";
      row[at] = type === "s" ? shared[Number(v)] ?? "" : type === "inlineStr" ? texts(inner) : unxml(v);
    }
    const full = Array.from({ length: row.length }, (_, i) => row[i] ?? "");
    if (full.some((x) => x.trim())) rows.push(full);
    if (rows.length > MAX_ROWS + 1) throw bad(`Import at most ${MAX_ROWS} rows at a time.`);
  }
  return rows;
}
export function readTable(filename: string, buf: Uint8Array) {
  const zip = buf[0] === 0x50 && buf[1] === 0x4b;
  const rows = zip ? parseXlsx(buf) : parseCsv(new TextDecoder("utf-8").decode(buf));
  if (rows.length < 2) throw bad("That file needs a heading row and at least one creator.");
  const headers = rows[0].slice(0, MAX_COLS).map((h) => h.trim());
  return { headers, rows: rows.slice(1).map((r) => headers.map((_, i) => (r[i] ?? "").trim().slice(0, MAX_CELL))) };
}
