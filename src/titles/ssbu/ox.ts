// ○×クイズ, the easy mode (README「○×クイズ」): one counterattack against one move, in time or not?
// Only what matters most in matches is asked about, down to the exact frame, but never what is obvious.
import { shuffle } from "../../core/random.ts";
import { judge, type Verdict } from "../../punish/judge.ts";
import type { SsbuData } from "./data.ts";
import { fighter } from "./question.ts";
import { candidates, offered, priority, type Move } from "./rules.ts";

export const OX_COUNT = 10;
export const OX_PRIORITY = 2; // counterattacks: common out of shield, or 最大反撃 (see priority)
export const OX_USE = 2; // moves of the opponent: common in matches
export const OX_FAR = 5; // frames to spare, or missing beyond the first, above which it is too obvious
const MAIN_WEIGHT = 4; // a 主力 move (use 3) comes up this many times as often as a common one

export interface OxPick {
  move: Move;
  option: string; // id of the counterattack
}

// 0 on both sides of the limit, as in chooseOptions: landing on the limit, or missing it by 1F
const distance = (v: Verdict) => (v.punishes ? v.margin : -v.margin - 1);

export function oxPicks(data: SsbuData, defenderId: string, rand: () => number, count = OX_COUNT): OxPick[] {
  const defender = fighter(data, defenderId);
  const mine = data.oos.get(defenderId) ?? [];
  const pool = data.moves
    .filter((m) => m.use >= OX_USE)
    .flatMap((move) => {
      const attacker = fighter(data, move.fighter);
      const options = offered(mine, move, attacker, defender.jumpsquat).filter((o) => priority(o) >= OX_PRIORITY);
      return judge(candidates(move, attacker, defender, options)).flatMap((v) => (distance(v) <= OX_FAR ? [{ move, v }] : []));
    });

  // about half ○, but not exactly, or the last answers could be counted out
  const yes = Math.floor(count / 2) - 1 + Math.floor(rand() * 3);
  const answers = shuffle(Array.from({ length: count }, (_, i) => i < yes), rand);
  const picked: typeof pool = [];
  const asked = (id: string) => picked.filter((p) => p.v.id === id).length;
  for (const answer of answers) {
    const fresh = pool.filter((c) => !picked.some((p) => p.move.fighter === c.move.fighter));
    const right = fresh.filter((c) => c.v.punishes === answer);
    const open = right.length ? right : fresh;
    // the counterattacks take turns, so that the set covers all of them
    const ids = shuffle([...new Set(open.map((c) => c.v.id))], rand).sort((a, b) => asked(a) - asked(b));
    const next = weighted(open.filter((c) => c.v.id === ids[0]), (c) => (c.move.use === 3 ? MAIN_WEIGHT : 1), rand);
    if (next) picked.push(next);
  }
  return picked.map(({ move, v }) => ({ move, option: v.id }));
}

function weighted<T>(list: readonly T[], weight: (x: T) => number, rand: () => number): T | undefined {
  let left = rand() * list.reduce((n, x) => n + weight(x), 0);
  return list.find((x) => (left -= weight(x)) < 0) ?? list.at(-1);
}
