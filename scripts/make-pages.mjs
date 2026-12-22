// After `vite build`: write dist/ssbu/{n}/index.html for every puzzle number.
// Link previews (X, Discord, LINE) do not run JavaScript, so each shared link
// needs its own page with the number and opponent in its title. The app ignores
// the path and always opens today's puzzle.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { esc } from "../src/core/html.ts";
import { loadData } from "./lib/data.mjs";

const DIST = path.resolve(import.meta.dirname, "..", "dist");
const SITE = "https://hankakudojo.github.io";
const shell = readFileSync(path.join(DIST, "ssbu", "index.html"), "utf8");
const { fighters, schedule } = loadData();

function replaceOnce(html, from, to) {
  if (!html.includes(from)) throw new Error(`make-pages: "${from}" not found in dist/ssbu/index.html`);
  return html.replace(from, to);
}

for (const p of schedule) {
  // escaped: some names contain "&" (Mr.ゲーム&ウォッチ)
  const title = esc(`反確道場 SP #${p.number} ${fighters.get(p.opponent)?.name ?? p.opponent}対面`);
  let html = shell;
  html = replaceOnce(html, "<title>反確道場 SP</title>", `<title>${title}</title>`);
  html = replaceOnce(html, '<meta property="og:title" content="反確道場 SP">', `<meta property="og:title" content="${title}">`);
  html = replaceOnce(html, `<meta property="og:url" content="${SITE}/ssbu/">`, `<meta property="og:url" content="${SITE}/ssbu/${p.number}/">`);
  const dir = path.join(DIST, "ssbu", String(p.number));
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "index.html"), html);
}
console.log(`make-pages: ${schedule.length} pages under dist/ssbu/`);
