// Daily records (README「記録」): days played, streaks, perfect games and the fastest time.
// The log is keyed by puzzle number; a puzzle is in the log once all its questions are answered.

export interface DailyResult {
  opponent?: string; // not in results saved on 2026-12-22 before #1 changed its opponent
  moves?: string[]; // the moves asked; not in results saved before #1 changed them, the same day
  defender: string;
  marks: boolean[]; // right or wrong, per question
  timeMs: number;
}

export type DailyLog = Record<string, DailyResult>;

export function scoreOf(r: DailyResult): number {
  return r.marks.filter(Boolean).length;
}

export function isPerfect(r: DailyResult): boolean {
  return r.marks.length > 0 && r.marks.every(Boolean);
}

// Consecutive puzzles solved up to today; today still unplayed does not break the streak
export function currentStreak(log: DailyLog, today: number): number {
  let n = log[today] ? today : today - 1;
  let count = 0;
  while (log[n]) {
    count++;
    n--;
  }
  return count;
}

export function bestStreak(log: DailyLog): number {
  const numbers = Object.keys(log).map(Number).sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  numbers.forEach((n, i) => {
    run = i > 0 && numbers[i - 1] === n - 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

export function daysPlayed(log: DailyLog): number {
  return Object.keys(log).length;
}

export function perfectCount(log: DailyLog): number {
  return Object.values(log).filter(isPerfect).length;
}

// Fastest perfect game: time only breaks ties between equal scores, so it is kept for 5 / 5
export function fastestPerfect(log: DailyLog): number | null {
  const times = Object.values(log).filter(isPerfect).map((r) => r.timeMs);
  return times.length ? Math.min(...times) : null;
}
