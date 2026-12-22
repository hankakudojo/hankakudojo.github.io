// Render scripts/og/og.html to public/og.png (1200×630) with a local Chrome or Edge.
// Run by hand when the design changes; the PNG is committed, so builds need no browser.
//
//   node scripts/make-og.mjs            (finds Chrome or Edge)
//   CHROME=/path/to/chrome node scripts/make-og.mjs
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(import.meta.dirname, "..");
const candidates = [
  process.env.CHROME,
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].filter(Boolean);
const browser = candidates.find((p) => existsSync(p));
if (!browser) {
  console.error("make-og: no Chrome or Edge found; set CHROME to its path");
  process.exit(1);
}
const out = path.join(ROOT, "public", "og.png");
execFileSync(browser, [
  "--headless=new",
  "--hide-scrollbars",
  "--force-device-scale-factor=1",
  "--window-size=1200,630",
  `--screenshot=${out}`,
  pathToFileURL(path.join(ROOT, "scripts", "og", "og.html")).href,
]);
console.log(`make-og: wrote ${path.relative(ROOT, out)}`);
