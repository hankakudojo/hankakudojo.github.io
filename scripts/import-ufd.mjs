// Import SSBU frame data from Ultimate Frame Data (https://ultimateframedata.com)
// into data/ssbu/*.csv.
//
// Only raw values are imported (damage, startup, total frames, landing lag).
// A move is kept only when our shieldstun / on-shield formulas reproduce the
// shieldstun and advantage that UFD lists for it, so every kept row is
// consistent with data/ssbu/README.md.
//
// Usage: node scripts/import-ufd.mjs [--refresh]
//   Pages are cached in .cache/ufd/ ; --refresh refetches them.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { FRESH, shieldstun, advantage, oosFrames } from "../src/titles/ssbu/rules.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const CACHE = path.join(ROOT, ".cache", "ufd");
const OUT = path.join(ROOT, "data", "ssbu");
const BASE = "https://ultimateframedata.com";
const DELAY_MS = 1500; // be polite to the source site
const REFRESH = process.argv.includes("--refresh");
// --only=mario,luigi : limit to some fighters (for trying the parser)
const ONLY = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",");

// UFD slug -> Japanese display name
const FIGHTERS = {
  mario: "マリオ", donkey_kong: "ドンキーコング", link: "リンク", samus: "サムス",
  dark_samus: "ダークサムス", yoshi: "ヨッシー", kirby: "カービィ", fox: "フォックス",
  pikachu: "ピカチュウ", luigi: "ルイージ", ness: "ネス", captain_falcon: "キャプテン・ファルコン",
  jigglypuff: "プリン", peach: "ピーチ", daisy: "デイジー", bowser: "クッパ",
  ice_climbers: "アイスクライマー", sheik: "シーク", zelda: "ゼルダ", dr_mario: "ドクターマリオ",
  pichu: "ピチュー", falco: "ファルコ", marth: "マルス", lucina: "ルキナ",
  young_link: "こどもリンク", ganondorf: "ガノンドロフ", mewtwo: "ミュウツー", roy: "ロイ",
  chrom: "クロム", mr_game_and_watch: "Mr.ゲーム&ウォッチ", meta_knight: "メタナイト", pit: "ピット",
  dark_pit: "ブラックピット", zero_suit_samus: "ゼロスーツサムス", wario: "ワリオ", snake: "スネーク",
  ike: "アイク", pt_squirtle: "ゼニガメ", pt_ivysaur: "フシギソウ", pt_charizard: "リザードン",
  diddy_kong: "ディディーコング", lucas: "リュカ", sonic: "ソニック", king_dedede: "デデデ",
  olimar: "ピクミン&オリマー", lucario: "ルカリオ", rob: "ロボット", toon_link: "トゥーンリンク",
  wolf: "ウルフ", villager: "むらびと", mega_man: "ロックマン", wii_fit_trainer: "Wii Fit トレーナー",
  rosalina_and_luma: "ロゼッタ&チコ", little_mac: "リトル・マック", greninja: "ゲッコウガ",
  mii_brawler: "Mii 格闘タイプ", mii_swordfighter: "Mii 剣術タイプ", mii_gunner: "Mii 射撃タイプ",
  palutena: "パルテナ", pac_man: "パックマン", robin: "ルフレ", shulk: "シュルク",
  bowser_jr: "クッパJr.", duck_hunt: "ダックハント", ryu: "リュウ", ken: "ケン",
  cloud: "クラウド", corrin: "カムイ", bayonetta: "ベヨネッタ", inkling: "インクリング",
  ridley: "リドリー", simon: "シモン", richter: "リヒター", king_k_rool: "キングクルール",
  isabelle: "しずえ", incineroar: "ガオガエン", piranha_plant: "パックンフラワー", joker: "ジョーカー",
  hero: "勇者", banjo_and_kazooie: "バンジョー&カズーイ", terry: "テリー", byleth: "ベレト/ベレス",
  minmin: "ミェンミェン", steve: "スティーブ/アレックス", sephiroth: "セフィロス", pyra: "ホムラ",
  mythra: "ヒカリ", kazuya: "カズヤ", sora: "ソラ",
};

const JUMPSQUAT = { kazuya: 7 }; // everyone else: 3

// Moves usable as "the move that hits the shield" (attacker side).
// Jabs are left out: they chain into follow-ups, which makes the question ambiguous.
const ATTACK_MOVES = {
  "Forward Tilt": ["ftilt", "横強", "ground"],
  "Up Tilt": ["utilt", "上強", "ground"],
  "Down Tilt": ["dtilt", "下強", "ground"],
  "Dash Attack": ["dashattack", "ダッシュ攻撃", "ground"],
  "Forward Smash": ["fsmash", "横スマ", "smash"],
  "Up Smash": ["usmash", "上スマ", "smash"],
  "Down Smash": ["dsmash", "下スマ", "smash"],
  "Neutral Air": ["nair", "空N", "aerial"],
  "Forward Air": ["fair", "空前", "aerial"],
  "Back Air": ["bair", "空後", "aerial"],
  "Up Air": ["uair", "空上", "aerial"],
  "Down Air": ["dair", "空下", "aerial"],
};

// Out-of-shield options (defender side): [category, UFD names (first found wins)] -> [id, name, type]
// "drop" options are shield drop (11F) followed by a grounded attack.
// Up Air is left out: it rarely hits a grounded opponent standing next to the shield.
// Up Smash needs no shield drop, so it is only listed as a direct option.
const OOS_OPTIONS = [
  ["specialattacks", ["Up B"], "upb", "上B", "upb"],
  ["groundattacks", ["Up Smash"], "usmash", "上スマ", "usmash"],
  ["aerialattacks", ["Neutral Air"], "nair", "空N", "aerial"],
  ["aerialattacks", ["Forward Air"], "fair", "空前", "aerial"],
  ["grabs", ["Grab"], "grab", "つかみ", "grab"],
  ["groundattacks", ["Jab 1", "Jab"], "drop_jab", "ガード解除弱", "drop"],
  ["groundattacks", ["Forward Tilt"], "drop_ftilt", "ガード解除横強", "drop"],
  ["groundattacks", ["Up Tilt"], "drop_utilt", "ガード解除上強", "drop"],
  ["groundattacks", ["Down Tilt"], "drop_dtilt", "ガード解除下強", "drop"],
  ["groundattacks", ["Forward Smash"], "drop_fsmash", "ガード解除横スマ", "drop"],
  ["groundattacks", ["Down Smash"], "drop_dsmash", "ガード解除下スマ", "drop"],
];

// --- fetching / parsing ---
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getPage(slug) {
  const file = path.join(CACHE, `${slug}.html`);
  if (!REFRESH && existsSync(file)) return { html: await readFile(file, "utf8"), fetched: false };
  const res = await fetch(`${BASE}/${slug}`, { headers: { "User-Agent": "Mozilla/5.0 (compatible; frame-data-import)" } });
  if (!res.ok) throw new Error(`${slug}: HTTP ${res.status}`);
  const html = await res.text();
  await writeFile(file, html);
  return { html, fetched: true };
}

const text = (s) => s.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
const field = (block, cls) => {
  const m = block.match(new RegExp(`<div class="${cls}">([\\s\\S]*?)</div>`));
  return m ? text(m[1]) : null;
};
// A single plain number, else null (multi-hit / variant values like "7/5" are not used)
const num = (s) => (s && /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null);
const list = (s) => {
  const parts = s?.split("/").map((p) => num(p.trim())) ?? [];
  return parts.length && !parts.includes(null) ? parts : null;
};

// Pick the hitbox a question assumes when a move lists several (e.g. Close/Far, Early/Late).
// Premise: the move hits on its first active frame, so "Late" hitboxes are out;
// among the rest, take the one with the longest shieldstun (the safest case for the attacker),
// so a punish we call guaranteed holds for every way the move can hit at that frame.
function pickHitbox(m) {
  if (m.damage !== null && m.shieldstun !== null) return { damage: m.damage, shieldstun: m.shieldstun, label: "" };
  const d = m.damageList, s = m.shieldstunList, labels = m.hitboxLabels;
  if (!d || !s || d.length !== s.length || labels.length !== d.length) return null;
  let best = null;
  for (let i = 0; i < d.length; i++) {
    if (/late/i.test(labels[i])) continue;
    if (!best || s[i] > best.shieldstun) best = { damage: d[i], shieldstun: s[i], label: labels[i] };
  }
  return best;
}

function parseMoves(html) {
  const moves = [];
  const sections = html.split(/<h2 class="movecategory" id="/).slice(1);
  for (const sec of sections) {
    const category = sec.slice(0, sec.indexOf('"'));
    for (const block of sec.split(/<div class="movecontainer/).slice(1)) {
      const name = field(block, "movename");
      if (!name) continue;
      const startupRaw = field(block, "startup");
      moves.push({
        category, name,
        startup: num(startupRaw),
        // first active frame of a multi-hit move ("3/9" -> 3); used for OoS options only
        firstActive: startupRaw && /^\d+/.test(startupRaw) ? Number(startupRaw.match(/^\d+/)[0]) : null,
        total: num(field(block, "totalframes")),
        landingLag: num(field(block, "landinglag")),
        damage: num(field(block, "basedamage")),
        shieldstun: num(field(block, "shieldstun")),
        advantage: num(field(block, "advantage")),
        // slash-separated per-hitbox values, e.g. "17.7/14.6" with labels "Far/Close"
        damageList: list(field(block, "basedamage")),
        shieldstunList: list(field(block, "shieldstun")),
        hitboxLabels: field(block, "whichhitbox")?.split("/").map((s) => s.trim()) ?? [],
        advantageList: list(field(block, "advantage")),
      });
    }
  }
  return moves;
}

function parseOosInfo(html) {
  // e.g. "Out of Shield, Up B — 3 frames", "Shield Grab (Grab, post-Shieldstun) — 10 frames"
  const out = {};
  for (const m of html.matchAll(/Out of Shield, ([^<—]+?) — (\d+) frames/g)) out[m[1].trim()] = Number(m[2]);
  const g = html.match(/Shield Grab \(Grab, post-Shieldstun\) — (\d+) frames/);
  if (g) out["Grab"] = Number(g[1]);
  return out;
}

function parseSpotDodge(html) {
  // e.g. notes "Intangible on frame 3-17." (Bayonetta: 6-17, Mythra: 7-21)
  for (const block of html.split('<div class="movecontainer').slice(1)) {
    const name = block.match(/class="movename"[^>]*>([\s\S]*?)<\/div>/)?.[1].replace(/<[^>]*>/g, "").trim();
    if (name !== "Spot Dodge") continue;
    const m = block.match(/Intangible on frame (\d+)/);
    return m ? Number(m[1]) : null;
  }
  return null;
}

// --- main ---
const csv = (rows) => rows.map((r) => r.map((v) => (v ?? "")).join(",")).join("\n") + "\n";

await mkdir(CACHE, { recursive: true });
const fighters = [["id", "name", "jumpsquat", "spotdodge", "short"]];
const moves = [["fighter", "id", "name", "kind", "damage", "startup", "hit", "total", "landing_lag", "shieldstun_mult", "shield_lag", "use", "source", "note"]];
const oos = [["fighter", "id", "name", "type", "startup", "hit", "first", "freq", "max", "misses_short", "combo", "better", "source", "note"]];
const report = { skipped: [], mismatched: [], oosMismatch: [] };

for (const [slug, jaName] of Object.entries(FIGHTERS)) {
  if (ONLY && !ONLY.includes(slug)) continue;
  const { html, fetched } = await getPage(slug);
  if (fetched) await sleep(DELAY_MS);
  const jumpsquat = JUMPSQUAT[slug] ?? 3;
  const spotdodge = parseSpotDodge(html);
  if (spotdodge === null) throw new Error(`${slug}: spot dodge intangibility not found`);
  fighters.push([slug, jaName, jumpsquat, spotdodge, ""]);
  const parsed = parseMoves(html);

  for (const m of parsed) {
    const def = ATTACK_MOVES[m.name];
    if (!def || !["groundattacks", "aerialattacks"].includes(m.category)) continue;
    const [id, name, kind] = def;
    const hb = pickHitbox(m);
    const frames = kind === "aerial" ? [m.startup, m.landingLag] : [m.startup, m.total];
    if (!hb || frames.includes(null) || !m.advantageList) {
      report.skipped.push(`${slug} ${m.name}: not usable (multi-hit or unpaired values)`);
      continue;
    }
    const move = { ...m, kind, damage: hb.damage };
    // UFD lists shieldstun from the base damage, and the advantage from the base or the fresh damage depending on the page.
    // Our formulas take a base damage and add the freshness bonus, so divide it out to get UFD's base figures
    const base = { ...move, damage: hb.damage / FRESH };
    const ss = shieldstun(base.damage, kind);
    const adv = advantage(base);
    // UFD lists one advantage per case; ours must be one of them
    if (ss !== hb.shieldstun || !(m.advantageList.includes(adv) || m.advantageList.includes(advantage(move)))) {
      report.mismatched.push(`${slug} ${m.name}${hb.label ? ` [${hb.label}]` : ""}: ours ss=${ss} adv=${adv} / UFD ss=${hb.shieldstun} adv=${m.advantageList.join("/")}`);
      continue;
    }
    moves.push([slug, id, name, kind, hb.damage, m.startup, "", kind === "aerial" ? "" : m.total, kind === "aerial" ? m.landingLag : "", "", "", 1, "UFD", hb.label ? `hitbox: ${hb.label}` : ""]);
  }

  const ufdOos = parseOosInfo(html);
  for (const [category, ufdNames, id, name, type] of OOS_OPTIONS) {
    // UFD names some moves like "Up B (Super Jump Punch)" or "Forward Tilt (Up)"; the first matching row wins
    let m;
    for (const n of ufdNames) {
      m = parsed.find((x) => x.category === category && (x.name === n || x.name.startsWith(`${n} (`)) && x.firstActive !== null);
      if (m) break;
    }
    if (!m) { report.skipped.push(`${slug} OOS ${ufdNames[0]}: not found or no startup`); continue; }
    const frames = oosFrames({ type, startup: m.firstActive }, jumpsquat);
    // UFD's own out-of-shield figures exist only for direct options and grab
    const ufdName = ufdNames[0];
    if (type !== "drop" && ufdOos[ufdName] !== undefined && ufdOos[ufdName] !== frames) {
      report.oosMismatch.push(`${slug} ${ufdName}: ours ${frames} / UFD ${ufdOos[ufdName]}`);
      continue;
    }
    oos.push([slug, id, name, type, m.firstActive, "", "", 1, "", "", "", "", "UFD", ""]);
  }
}

await writeFile(path.join(OUT, "fighters.csv"), csv(fighters));
await writeFile(path.join(OUT, "moves.csv"), csv(moves));
await writeFile(path.join(OUT, "oos.csv"), csv(oos));
await writeFile(path.join(CACHE, "report.json"), JSON.stringify(report, null, 2));

console.log(`fighters ${fighters.length - 1}, moves ${moves.length - 1}, oos ${oos.length - 1}`);
console.log(`skipped ${report.skipped.length}, formula mismatch ${report.mismatched.length}, oos mismatch ${report.oosMismatch.length}`);
if (process.argv.includes("--verbose")) console.log(JSON.stringify(report, null, 2));
