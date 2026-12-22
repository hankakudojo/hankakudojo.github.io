// One play of 今日のお題 (○× or 4択), one 特訓 set, one ランダム5問クイズ or one ○×クイズドリル. Saved after every step, so a closed tab resumes where it was.
// The time counts while a question is on screen, closed tab included, and stops during explanations.
// The options shown are fixed at the start, so a data fix published mid-game does not swap them.

// The quizzes with an opponent per question, which leave no record
export type Quiz = "random" | "ox";
// 今日のお題, once a day each: 4択, and ○× on the same moves
export type Daily = "daily" | "daily-ox";
export type Mode = Daily | "training" | Quiz;

export const isDaily = (mode: Mode): mode is Daily => mode === "daily" || mode === "daily-ox";
export const isOx = (mode: Mode): boolean => mode === "ox" || mode === "daily-ox";

export interface GameState {
  mode: Mode;
  number: number; // puzzle number of 今日のお題; 0 for the others
  opponent: string; // empty in the quizzes
  opponents?: string[]; // the quizzes: the opponent of each question
  defender: string;
  moves: string[]; // move ids, in play order
  options: string[][]; // option ids shown, per question; the one asked about in ○×
  retry?: true; // only questions missed before
  picks: (string[] | null)[]; // [] means 確定なし, or × in ○×
  marks: (boolean | null)[];
  index: number;
  phase: "question" | "explain" | "done";
  elapsedMs: number; // time of the questions already answered
  shownAt: number | null; // when the current question was shown; null outside questions
}

export type GameSetup = Pick<GameState, "mode" | "number" | "opponent" | "opponents" | "defender" | "moves" | "options" | "retry">;

export function startGame(setup: GameSetup, now: number): GameState {
  return {
    ...setup,
    picks: setup.moves.map(() => null),
    marks: setup.moves.map(() => null),
    index: 0,
    phase: "question",
    elapsedMs: 0,
    shownAt: now,
  };
}

export function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x) => b.includes(x));
}

export function submit(g: GameState, picked: readonly string[], answer: readonly string[], now: number): GameState {
  if (g.phase !== "question") return g;
  const spent = g.shownAt === null ? 0 : Math.max(0, now - g.shownAt); // a clock set back counts as 0
  const picks = [...g.picks];
  const marks = [...g.marks];
  picks[g.index] = [...picked];
  marks[g.index] = sameSet(picked, answer);
  return { ...g, picks, marks, phase: "explain", elapsedMs: g.elapsedMs + spent, shownAt: null };
}

export function advance(g: GameState, now: number): GameState {
  if (g.phase !== "explain") return g;
  if (g.index + 1 >= g.moves.length) return { ...g, phase: "done" };
  return { ...g, index: g.index + 1, phase: "question", shownAt: now };
}

// The opponent of the question on screen
export function opponentOf(g: GameState): string {
  return g.opponents?.[g.index] ?? g.opponent;
}

export function answeredCount(g: GameState): number {
  return g.marks.filter((m) => m !== null).length;
}

export function marksOf(g: GameState): boolean[] {
  return g.marks.map((m) => m === true);
}

// A saved game is trusted only if its arrays line up (storage can hold anything)
export function isGameState(v: unknown): v is GameState {
  if (!v || typeof v !== "object") return false;
  const g = v as Partial<GameState>;
  const n = g.moves?.length ?? -1;
  const strings = (a: unknown): boolean => Array.isArray(a) && a.every((x) => typeof x === "string");
  return (
    (g.mode === "random" || g.mode === "ox" ? strings(g.opponents) && g.opponents?.length === n : g.mode === "daily" || g.mode === "daily-ox" || g.mode === "training") &&
    Number.isInteger(g.number) &&
    typeof g.opponent === "string" &&
    typeof g.defender === "string" &&
    strings(g.moves) &&
    n > 0 &&
    Array.isArray(g.options) && g.options.length === n && g.options.every(strings) &&
    Array.isArray(g.picks) && g.picks.length === n && g.picks.every((p) => p === null || strings(p)) &&
    Array.isArray(g.marks) && g.marks.length === n && g.marks.every((m) => m === null || typeof m === "boolean") &&
    Number.isInteger(g.index) &&
    (g.index ?? -1) >= 0 &&
    (g.index ?? n) < n &&
    (g.phase === "question" || g.phase === "explain" || g.phase === "done") &&
    typeof g.elapsedMs === "number" && Number.isFinite(g.elapsedMs) &&
    (g.shownAt === null || (typeof g.shownAt === "number" && Number.isFinite(g.shownAt)))
  );
}
