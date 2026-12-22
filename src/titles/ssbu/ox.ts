// ○×, the normal way to play (README「○×クイズドリル」「今日のお題」): one counterattack against one move, in time or not?
// Only what matters most in matches is asked about, down to the exact frame, but never what is obvious.
import { mulberry32, seedOf, shuffle } from "../../core/random.ts";
import { judge, type Verdict } from "../../punish/judge.ts";
import type { Puzzle, SsbuData } from "./data.ts";
import { fighter, findMove } from "./question.ts";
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

// The main counterattacks of the defender against a move
function mainVerdicts(data: SsbuData, move: Move, defenderId: string): Verdict[] {
  const attacker = fighter(data, move.fighter);
  const defender = fighter(data, defenderId);
  const options = offered(data.oos.get(defenderId) ?? [], move, attacker, defender.jumpsquat).filter((o) => priority(o) >= OX_PRIORITY);
  return judge(candidates(move, attacker, defender, options));
}

export function oxPicks(data: SsbuData, defenderId: string, rand: () => number, count = OX_COUNT): OxPick[] {
  const pool = data.moves
    .filter((m) => m.use >= OX_USE)
    .flatMap((move) => mainVerdicts(data, move, defenderId).flatMap((v) => (distance(v) <= OX_FAR ? [{ move, v }] : [])));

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

// 今日のお題 in ○×: the moves of the day, in their order, with one counterattack each. The same for everyone with
// the same 自キャラ. The moves are given, so an obvious one is asked about where nothing is close
export function oxDaily(data: SsbuData, puzzle: Puzzle, defenderId: string): OxPick[] {
  const rand = mulberry32(seedOf(`ssbu:ox:${puzzle.number}:${defenderId}`));
  const all = puzzle.moves.map((id) => {
    const move = findMove(data, puzzle.opponent, id);
    return { move, verdicts: mainVerdicts(data, move, defenderId) };
  });
  const close = all.map(({ move, verdicts }) => {
    const nearest = Math.min(...verdicts.map(distance));
    return { move, verdicts: verdicts.filter((v) => distance(v) <= Math.max(OX_FAR, nearest)) };
  });
  // two or three ○ if the moves allow; an obvious question is better than five of the same answer
  let from = close;
  let answers = balanced(close.map((c) => c.verdicts), rand);
  if (!(answers.includes(true) && answers.includes(false))) {
    from = all;
    answers = balanced(all.map((c) => c.verdicts), rand);
  }
  const asked: string[] = [];
  const times = (v: Verdict) => asked.filter((id) => id === v.id).length;
  const obvious = (v: Verdict) => Math.max(0, distance(v) - OX_FAR);
  return from.map(({ move, verdicts }, i) => {
    const fit = verdicts.filter((v) => v.punishes === answers[i]);
    const [v] = shuffle(fit, rand).sort((a, b) => obvious(a) - obvious(b) || times(a) - times(b));
    if (!v) throw new Error(`no counterattack to ask about: ${defenderId} vs ${move.fighter} ${move.id}`);
    asked.push(v.id);
    return { move, option: v.id };
  });
}

// ○ or × for each question, among those it can have, as even as possible
function balanced(questions: readonly Verdict[][], rand: () => number): boolean[] {
  let plans: boolean[][] = [[]];
  for (const verdicts of questions) {
    const sides = [true, false].filter((side) => verdicts.some((v) => v.punishes === side));
    plans = plans.flatMap((plan) => sides.map((side) => [...plan, side]));
  }
  const lean = (plan: boolean[]) => Math.abs(plan.filter(Boolean).length - questions.length / 2);
  const best = Math.min(...plans.map(lean));
  return shuffle(plans.filter((plan) => lean(plan) === best), rand)[0] ?? [];
}

function weighted<T>(list: readonly T[], weight: (x: T) => number, rand: () => number): T | undefined {
  let left = rand() * list.reduce((n, x) => n + weight(x), 0);
  return list.find((x) => (left -= weight(x)) < 0) ?? list.at(-1);
}
