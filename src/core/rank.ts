// 段位: how far the right answers add up (README「段位」). A belt per stage, as in a dojo: white, yellow,
// brown, then black, whose gold stripes count the 段.
export type Belt = "white" | "yellow" | "brown" | "black";

export interface Rank {
  name: string;
  belt: Belt;
  stripes: number;
  from: number; // right answers it takes
}

const stage = (belt: Belt, names: string, froms: readonly number[]): Rank[] =>
  names.split(" ").map((name, i) => ({ name, belt, stripes: i + 1, from: froms[i] ?? Infinity }));

// Close together at first, so that the first set already leads to one; then further and further apart
export const RANKS: readonly Rank[] = [
  { name: "入門", belt: "white", stripes: 0, from: 0 },
  ...stage("white", "十級 九級 八級", [5, 10, 15]),
  ...stage("yellow", "七級 六級 五級", [20, 35, 55]),
  ...stage("brown", "四級 三級 二級 一級", [80, 100, 125, 150]),
  ...stage("black", "初段 二段 三段 四段 五段 六段 七段 八段 九段 十段", [200, 260, 340, 440, 560, 700, 860, 1040, 1250, 1500]),
];

export const BELT_NAME: Readonly<Record<Belt, string>> = { white: "白帯", yellow: "黄帯", brown: "茶帯", black: "黒帯" };

export interface Standing {
  rank: Rank;
  next: Rank | null; // null at the top
  left: number; // right answers to the next one
  progress: number; // 0 to 1, from this rank to the next
}

export function standing(correct: number): Standing {
  let i = 0;
  while (i + 1 < RANKS.length && correct >= RANKS[i + 1]!.from) i++;
  const rank = RANKS[i]!;
  const next = RANKS[i + 1] ?? null;
  return next ? { rank, next, left: next.from - correct, progress: (correct - rank.from) / (next.from - rank.from) } : { rank, next, left: 0, progress: 1 };
}

// Right answers in a row up to the given question
export function comboAt(marks: readonly (boolean | null)[], index: number): number {
  let n = 0;
  while (index - n >= 0 && marks[index - n] === true) n++;
  return n;
}

export const bestCombo = (marks: readonly (boolean | null)[]): number => Math.max(0, ...marks.map((_, i) => comboAt(marks, i)));
