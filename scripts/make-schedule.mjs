// Build data/ssbu/schedule.csv: the opponent and the 5 moves of each puzzle number.
// The rules are described in README.md ("出題の組み方").
//
// Usage: node scripts/make-schedule.mjs [--cycles=2]
//
// Regenerate freely before launch. Once numbers are published, do not regenerate:
// published rows must never change (shared links point at them).

import { writeFileSync } from "node:fs";
import path from "node:path";
import { DATA_DIR, loadData } from "./lib/data.mjs";
import { advantage, oosFrames, punishLimit } from "../src/titles/ssbu/rules.ts";
import { mulberry32, shuffle } from "../src/core/random.ts";

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];
const CYCLES = Number(arg("cycles") ?? 2);

const MOVES_PER_DAY = 5;
const CHOICES = 5;
const LOW_DISADVANTAGE = 8; // at most one move this safe per day (mostly "no punish")
const MOVE_ORDER = ["ftilt", "utilt", "dtilt", "dashattack", "fsmash", "usmash", "dsmash", "nair", "fair", "bair", "uair", "dair", "nb", "sb", "db"];

const { fighters, moves, oos } = loadData();

// Share of defenders for whom the 5-choice question can mix punishing and non-punishing options
function mixedShare(move) {
  const D = -advantage(move);
  const attacker = fighters.get(move.fighter);
  let mixed = 0;
  for (const [id, opts] of oos) {
    const js = fighters.get(id).jumpsquat;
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
  if (order[0] === prev) [order[0], order[1]] = [order[1], order[0]]; // no same opponent two days in a row
  for (const f of order) {
    const picked = pickMoves(byOpponent.get(f), usedMoves.get(f));
    picked.forEach((m) => usedMoves.get(f).add(m.id));
    rows.push([++number, f, ...picked.map((m) => m.id)]);
    prev = f;
  }
}

writeFileSync(path.join(DATA_DIR, "schedule.csv"), rows.map((r) => r.join(",")).join("\n") + "\n");
console.log(`schedule: ${number} days (${opponents.length} opponents x ${CYCLES} cycles)`);
