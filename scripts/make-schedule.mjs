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
import { CHOICES } from "../src/punish/question.ts";

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];
const CYCLES = Number(arg("cycles") ?? 2);
const FROM = Number(arg("from"));
if (!(FROM >= 1)) throw new Error("--from=N is required: the first number to generate");

const MOVES_PER_DAY = 5;
// #1 is chosen by hand: its opponent trades places with the one the shuffle gives
const FIRST = "donkey_kong";
const FIRST_MOVES = ["ftilt", "dashattack", "dsmash", "bair", "dair"];
const MIN_GROUPS = 3; // smash, tilt, dash attack, aerial, special: from at least 3 of them ...
const GOOD_GROUPS = 4; // ... and from 4 where the moves allow it
const USE_VALUE = [-0.8, 0, 0.4, 0.7]; // a light preference for the moves seen often in matches, by `use` in moves.csv
const LOW_AERIAL = 2; // aerials people do land with at the lowest height, which the question assumes: `use` 2 or 3
const USED_WEIGHT = 0.6; // from cycle 2 on, moves already asked give way to the others
const LOW_DISADVANTAGE = 8; // at most one move this safe per day (mostly "no punish")
const MOVE_ORDER = ["ftilt", "utilt", "dtilt", "dashattack", "fsmash", "usmash", "dsmash", "nair", "fair", "bair", "uair", "dair", "nb", "sb", "db"];

const { fighters, moves, oos, schedule } = loadData();

// Share of defenders for whom the question can mix punishing and non-punishing options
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

// The five kinds of moves a day is spread over
const groupOf = (m) => (m.kind === "smash" || m.kind === "aerial" ? m.kind : m.id.endsWith("tilt") ? "tilt" : m.id === "dashattack" ? "dash" : "special");

// The best 5 of the opponent's moves (README "1 日 5 技の選び方"). There are at most 16 moves, so every set is tried.
function pickMoves(list, used) {
  const aerials = list.filter((m) => m.kind === "aerial");
  let best = null;
  const set = [];
  const visit = (from) => {
    if (set.length === MOVES_PER_DAY) {
      const score = scoreOf(set, used, aerials);
      if (!best || score > best.score + 1e-9) best = { score, moves: [...set] };
      return;
    }
    for (let i = from; i <= list.length - (MOVES_PER_DAY - set.length); i++) {
      set.push(list[i]);
      visit(i + 1);
      set.pop();
    }
  };
  visit(0);
  return best.moves.sort((a, b) => MOVE_ORDER.indexOf(a.id) - MOVE_ORDER.indexOf(b.id));
}

// The weights are far enough apart that a rule only gives way to the ones before it, except the last three, which are balanced
function scoreOf(set, used, aerials) {
  const groups = new Map();
  for (const m of set) groups.set(groupOf(m), (groups.get(groupOf(m)) ?? 0) + 1);
  const low = set.filter((m) => m.disadvantage <= LOW_DISADVANTAGE).length;
  const alike = set.length - new Set(set.map((m) => m.disadvantage)).size; // almost the same question twice
  let score = -100 * Math.max(0, MIN_GROUPS - groups.size) - 30 * Math.max(0, low - 1) - 20 * alike;
  const odd = set.filter((m) => m.kind === "aerial" && m.use < LOW_AERIAL).length;
  score -= 40 * odd + 15 * set.filter((m) => m.kind === "aerial" && waits(m, set, used, aerials)).length;
  score -= 10 * Math.max(0, GOOD_GROUPS - groups.size) + 3 * [...groups.values()].filter((n) => n > 2).length;
  for (const m of set) score += m.share + USE_VALUE[m.use] - (used.has(m.id) ? USED_WEIGHT : 0);
  return score;
}

// An aerial waits while one that is landed with more often has not been asked yet: its turn comes in a later cycle
const waits = (m, set, used, aerials) => aerials.some((a) => a.use > m.use && !set.includes(a) && !used.has(a.id));

// スティーブ is a fighter per tool material. Only the first takes part in the shuffle, so that the others can be put
// at even intervals and never come close together
const MATERIALS = opponents.filter((f) => f.startsWith("steve"));
function spread(order) {
  const total = order.length + MATERIALS.length - 1;
  const at = order.indexOf("steve");
  const steves = [...MATERIALS.slice(MATERIALS.indexOf("steve")), ...MATERIALS.slice(0, MATERIALS.indexOf("steve"))];
  const slot = new Map(steves.map((f, i) => [(at + Math.round((i * total) / steves.length)) % total, f]));
  const rest = order.filter((f) => f !== "steve");
  return Array.from({ length: total }, (_, i) => slot.get(i) ?? rest.shift());
}

const rows = [["number", "opponent", "move1", "move2", "move3", "move4", "move5"]];
const usedMoves = new Map(opponents.map((f) => [f, new Set()]));
let number = 0, prev = null;
for (let cycle = 1; cycle <= CYCLES; cycle++) {
  const seed = mulberry32(20261222 + cycle); // deterministic, so the schedule is reproducible
  const order = spread(shuffle(opponents.filter((f) => f === "steve" || !MATERIALS.includes(f)), seed));
  if (cycle === 1) {
    const i = order.indexOf(FIRST);
    [order[0], order[i]] = [order[i], order[0]];
  }
  if (order[0] === prev) [order[0], order[1]] = [order[1], order[0]]; // no same opponent two days in a row
  for (const f of order) {
    number++;
    const kept = number < FROM ? schedule[number - 1] : null;
    if (kept && kept.opponent !== f) throw new Error(`#${number} is published with ${kept.opponent}, but the order now gives ${f}`);
    const ids = kept ? kept.moves : number === 1 ? FIRST_MOVES : pickMoves(byOpponent.get(f), usedMoves.get(f)).map((m) => m.id);
    ids.forEach((id) => usedMoves.get(f).add(id));
    rows.push([number, f, ...ids]);
    prev = f;
  }
}

writeFileSync(path.join(DATA_DIR, "schedule.csv"), rows.map((r) => r.join(",")).join("\n") + "\n");
console.log(`schedule: ${number} days (${opponents.length} opponents x ${CYCLES} cycles)`);
