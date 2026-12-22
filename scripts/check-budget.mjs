// After the build: fail when a first visit to /ssbu/ would transfer more than the budget (gzip).
// Counts the page, everything it links or preloads, and the fonts its CSS uses.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const BUDGET = 150 * 1024;
const DIST = path.resolve(import.meta.dirname, "..", "dist");
const page = "ssbu/index.html";

const files = new Set([page]);
const html = readFileSync(path.join(DIST, page), "utf8");
for (const m of html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="(\/[^"?]+)[^"]*"/g)) files.add(m[1].slice(1));
for (const f of [...files].filter((f) => f.endsWith(".css"))) {
  for (const m of readFileSync(path.join(DIST, f), "utf8").matchAll(/url\("?(\/[^")]+)"?\)/g)) files.add(m[1].slice(1));
}

let total = 0;
const rows = [];
for (const f of files) {
  const p = path.join(DIST, f);
  if (!existsSync(p)) throw new Error(`check-budget: ${f} is referenced but missing`);
  const size = gzipSync(readFileSync(p), { level: 9 }).length;
  total += size;
  rows.push(`  ${(size / 1024).toFixed(1).padStart(6)} KB  ${f}`);
}
console.log(`check-budget: first visit to /${page}\n${rows.join("\n")}\n  ${(total / 1024).toFixed(1).padStart(6)} KB  total (budget ${BUDGET / 1024} KB)`);
if (total > BUDGET) {
  console.error("check-budget: over budget");
  process.exit(1);
}
