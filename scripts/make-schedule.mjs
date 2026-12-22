// Build data/ssbu/schedule.csv: the opponent and the 5 moves of each puzzle number.
// The rules are described in README.md ("出題の組み方").
//
// Usage: node scripts/make-schedule.mjs --from=N [--cycles=2]
//
// Published rows must never change (players compare the same five moves), so rows below N are
// kept as they are. Pass the first number nobody can have played yet, with a day to spare.

import { writeFileSync } from "node:fs";
import path from "node:path";
import { DATA_DIR, loadData } from "./lib/data.mjs";
import { advantage, offered, oosFrames, punishLimit } from "../src/titles/ssbu/rules.ts";
import { mulberry32, shuffle } from "../src/core/random.ts";

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];
const CYCLES = Number(arg("cycles") ?? 2);
const FROM = Number(arg("from"));
if (!(FROM >= 1)) throw new Error("--from=N is required: the first number to generate");

const MOVES_PER_DAY = 5;
const CHOICES = 5;
const FIRST = "donkey_kong"; // the opponent of #1, chosen by hand: it trades places with the one the shuffle gives
const LOW_DISADVANTAGE = 8; // at most one move this safe per day (mostly "no punish")
const MOVE_ORDER = ["ftilt", "utilt", "dtilt", "dashattack", "fsmash", "usmash", "dsmash", "nair", "fair", "bair", "uair", "dair", "nb", "sb", "db"];

const { fighters, moves, oos, schedule } = loadData();

// Share of defenders for whom the 5-choice question can mix punishing and non-punishing options
function mixedShare(move) {
  const D = -advantage(move);
  const attacker = fighters.get(move.fighter);
  let mixed = 0;
  for (const [id, all] of oos) {
    const js = fighters.get(id).jumpsquat;
    const opts = offered(all, move, attacker, js);
    const punishing = opts.filter((o) => oosFrames(o, js) <= punishLimit(o, D, attacker)).length;
    const lo = Math.max(0, CHOICES - (opts.length - punishing));
    const hi = Math.min(CHOICES, punishing);
    if (lo < hi) mixed++;
  }
  return mixed / oos.size;
}

const byOpponent = new Map();
for (const m of moves) {
  const item = { ...m, disadvantage: -advantage(m), share: mixedShare(m) };
  if (!byOpponent.has(m.fighter)) byOpponent.set(m.fighter, []);
  byOpponent.get(m.fighter).push(item);
}
const opponents = [...byOpponent.keys()].filter((f) => byOpponent.get(f).length >= MOVES_PER_DAY);

function pickMoves(list, used) {
  // unused moves first (from cycle 2 on), then the ones whose questions mix answers most
  const sorted = [...list].sort((a, b) => (used.has(a.id) - used.has(b.id)) || (b.share - a.share));
  const out = [];
  let low = 0;
  for (const m of sorted) {
    if (out.length >= MOVES_PER_DAY) break;
    if (out.some((x) => x.disadvantage === m.disadvantage)) continue; // it would be almost the same question
    if (m.disadvantage <= LOW_DISADVANTAGE) { if (low >= 1) continue; low++; }
    out.push(m);
  }
  // still short: reuse other moves before breaking the low-disadvantage limit
  const rest = sorted.filter((m) => !out.includes(m));
  rest.sort((a, b) => (a.disadvantage <= LOW_DISADVANTAGE) - (b.disadvantage <= LOW_DISADVANTAGE));
  for (const m of rest) if (out.length < MOVES_PER_DAY) out.push(m);
  // both a grounded move and an aerial
  for (const needAerial of [true, false]) {
    const ok = out.some((m) => (m.kind === "aerial") === needAerial);
    const cand = sorted.find((m) => (m.kind === "aerial") === needAerial && !out.includes(m));
    if (!ok && cand) out[out.length - 1] = cand;
  }
  return out.sort((a, b) => MOVE_ORDER.indexOf(a.id) - MOVE_ORDER.indexOf(b.id));
}

const rows = [["number", "opponent", "move1", "move2", "move3", "move4", "move5"]];
const usedMoves = new Map(opponents.map((f) => [f, new Set()]));
let number = 0, prev = null;
for (let cycle = 1; cycle <= CYCLES; cycle++) {
  const order = shuffle(opponents, mulberry32(20261222 + cycle)); // deterministic, so the schedule is reproducible
  if (cycle === 1) {
    const i = order.indexOf(FIRST);
    [order[0], order[i]] = [order[i], order[0]];
  }
  if (order[0] === prev) [order[0], order[1]] = [order[1], order[0]]; // no same opponent two days in a row
  for (const f of order) {
    number++;
    const kept = number < FROM ? schedule[number - 1] : null;
    if (kept && kept.opponent !== f) throw new Error(`#${number} is published with ${kept.opponent}, but the order now gives ${f}`);
    const ids = kept ? kept.moves : pickMoves(byOpponent.get(f), usedMoves.get(f)).map((m) => m.id);
    ids.forEach((id) => usedMoves.get(f).add(id));
    rows.push([number, f, ...ids]);
    prev = f;
  }
}

writeFileSync(path.join(DATA_DIR, "schedule.csv"), rows.map((r) => r.join(",")).join("\n") + "\n");
console.log(`schedule: ${number} days (${opponents.length} opponents x ${CYCLES} cycles)`);
