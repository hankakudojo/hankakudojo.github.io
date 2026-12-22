// Pick the choices of one question from the judged counterattacks (README「選択肢（5 択）」):
// - what people use out of shield (priority, given by the title) and what is close to the limit come
//   first. Each priority level counts as PRIORITY_STEP closer. Past NEAR frames from the limit, distance
//   counts half: with that much room, what people actually use matters more than the exact frames
// - a second counterattack of a low priority (below COMMON) at the same distance from the limit
//   counts as REPEAT farther.
//   Distance, not frames: a grab and an aerial with the same frames can differ, because the
//   grab's limit is later
// - each question leans to one side of the limit by up to LEAN, so how many of the five punish varies
// - both sides are shown whenever both exist
// - shown in the title's candidate order
// Everything is derived from `key`, so the same key gives everyone the same question, and a fix to
// one counterattack in the data only changes questions that show it before or after the fix.
import { mulberry32, seedOf } from "../core/random.ts";
import type { Verdict } from "./judge.ts";

export const CHOICES = 5;
export const PRIORITY_STEP = 3;
export const COMMON = 2;
export const NEAR = 6;
export const REPEAT = 3;
export const LEAN = 3;

export interface Question {
  options: Verdict[]; // in candidate order
  answer: string[]; // ids of the options that punish; empty means 確定なし
}

// How far from the limit, 0 on both sides of it:
// punishes exactly at the limit (margin 0) -> 0, misses by 1F (margin -1) -> 0, misses by 2F -> 1
function closeness(v: Verdict): number {
  const frames = v.punishes ? v.margin : -v.margin - 1;
  return frames <= NEAR ? frames : NEAR + (frames - NEAR) / 2;
}

// A fixed number in [0, 1) per key and counterattack, independent of the other counterattacks
function draw(key: string, id: string): number {
  return mulberry32(seedOf(`${key}:${id}`))();
}

export function chooseOptions(verdicts: readonly Verdict[], key: string, choices = CHOICES): Question {
  const lean = (mulberry32(seedOf(key))() * 2 - 1) * LEAN;
  // Lower comes first. The draw (below 1) only orders equal ones
  const rest = verdicts.map((v, pos) => ({
    v,
    pos,
    rank: closeness(v) - (v.priority ?? 0) * PRIORITY_STEP + (v.punishes ? lean : -lean),
    draw: draw(key, v.id),
  }));
  type Entry = (typeof rest)[number];
  const picked: Entry[] = [];
  // Take the first in rank among those that pass
  const take = (pass: (e: Entry) => boolean): Entry | undefined => {
    const seen = new Set(picked.map((p) => p.v.margin));
    const rank = (e: Entry) => e.rank + ((e.v.priority ?? 0) < COMMON && seen.has(e.v.margin) ? REPEAT : 0);
    const best = rest.filter(pass).sort((a, b) => rank(a) - rank(b) || a.draw - b.draw || a.pos - b.pos)[0];
    if (!best) return undefined;
    rest.splice(rest.indexOf(best), 1);
    picked.push(best);
    return best;
  };
  while (picked.length < choices && take(() => true));

  // One side only, though the other exists: its first takes the place of the last one picked
  const side = picked[0]?.v.punishes;
  if (picked.length > 1 && picked.every((e) => e.v.punishes === side) && rest.some((e) => e.v.punishes !== side)) {
    picked.pop();
    take((e) => e.v.punishes !== side);
  }

  const options = picked.sort((a, b) => a.pos - b.pos).map((e) => e.v);
  return { options, answer: options.filter((v) => v.punishes).map((v) => v.id) };
}
