// What the app keeps in this browser: the chosen fighter, 今日のお題 results, games in progress
// and 特訓 records. Everything read back is checked, since storage can hold anything.
import { isDaily, isGameState, type Daily, type GameState, type Mode, type Quiz } from "../core/game.ts";
import { scoreOf, type DailyLog, type DailyResult } from "../core/records.ts";
import { createStore } from "../core/storage.ts";
import { data } from "../titles/ssbu/load.ts";
import { asDefender } from "../titles/ssbu/rules.ts";

export const STORE_PREFIX = "hankakudojo:ssbu:";
const store = createStore(STORE_PREFIX);

export function getDefender(isFighter: (id: string) => boolean): string | null {
  const id = store.get<unknown>("defender", null);
  return typeof id === "string" && isFighter(id) ? asDefender(id) : null;
}

export function setDefender(id: string): void {
  store.set("defender", id);
}

function isResult(v: unknown): v is DailyResult {
  const r = v as Partial<DailyResult> | null;
  return !!r && typeof r.defender === "string" && Array.isArray(r.marks) && typeof r.timeMs === "number";
}

// 4択 and ○× are recorded apart
const LOG: Readonly<Record<Daily, string>> = { daily: "daily-log", "daily-ox": "daily-ox-log" };

export function getLog(mode: Daily): DailyLog {
  const raw = store.get<Record<string, unknown>>(LOG[mode], {});
  const log: DailyLog = {};
  if (raw && typeof raw === "object") {
    for (const [n, r] of Object.entries(raw)) if (/^\d+$/.test(n) && isResult(r)) log[n] = r;
  }
  return log;
}

// The days played in either way: they count for one streak
export function daysLog(): DailyLog {
  return { ...getLog("daily-ox"), ...getLog("daily") };
}

// These changed on the day they were published: #1 its opponent and then a move, #3 a move (README「日替わりの相手」).
// What was played before that is not the puzzle of now, so everyone can play it again
const CHANGED = [1, 3];
function replaced(n: number, moves: string[] | undefined): boolean {
  return CHANGED.includes(n) && moves?.join() !== data.schedule[n - 1]?.moves.join();
}

// The result of #n as the schedule has it now. One from before a change stays in the records
// (days played, streaks) until the new one is finished, but does not count as having played it
export function resultOf(mode: Daily, n: number, opponent: string): DailyResult | undefined {
  const r = getLog(mode)[n];
  return r && (r.opponent ?? opponent) === opponent && !replaced(n, r.moves) ? r : undefined;
}

export function saveDaily(mode: Daily, n: number, result: DailyResult): void {
  store.set(LOG[mode], { ...getLog(mode), [n]: result });
}

// Right answers in ○×, towards エキスパートモード: 今日のお題 has them in its log, ○×クイズドリル only counts them here
export function oxCorrect(): number {
  const n = store.get<unknown>("ox-drill-correct", 0);
  const drill = typeof n === "number" && Number.isInteger(n) && n > 0 ? n : 0;
  return Object.values(getLog("daily-ox")).reduce((sum, r) => sum + scoreOf(r), drill);
}

export function countDrillCorrect(): void {
  const n = store.get<unknown>("ox-drill-correct", 0);
  store.set("ox-drill-correct", typeof n === "number" && Number.isInteger(n) && n > 0 ? n + 1 : 1);
}

// ランダム5問クイズ leaves no record of its own: only its right answers are counted, for 段位
function randomCorrect(): number {
  const n = store.get<unknown>("random-correct", 0);
  return typeof n === "number" && Number.isInteger(n) && n > 0 ? n : 0;
}

export function countRandomCorrect(n: number): void {
  store.set("random-correct", randomCorrect() + n);
}

// Every right answer in this browser, whatever the 自キャラ: what 段位 is made of. All but the counter above
// comes from the records, so what was played before 段位 existed counts too
export function totalCorrect(): number {
  const daily = Object.values(getLog("daily")).reduce((sum, r) => sum + scoreOf(r), 0);
  const training = Object.values(book()).flatMap((mine) => Object.values(mine)).reduce((sum, r) => sum + r.correct, 0);
  return oxCorrect() + daily + training + randomCorrect();
}

// Whether a screen of エキスパートモード has been opened: until then, the app says that it is open
export function expertSeen(): boolean {
  return store.get<unknown>("expert-seen", false) === true;
}

export function setExpertSeen(): void {
  if (!expertSeen()) store.set("expert-seen", true);
}

// Whether its opening has been celebrated
export const expertCheered = (): boolean => store.get<unknown>("expert-cheered", false) === true;
export const setExpertCheered = (): void => store.set("expert-cheered", true);

// The side the top was left on, ノーマル or エキスパート. Without one, it shows the newest that is open (context.ts)
export function getSide(): Daily | null {
  const side = store.get<unknown>("side", null);
  return side === "daily" || side === "daily-ox" ? side : null;
}

export const setSide = (side: Daily): void => store.set("side", side);

export function getGame(mode: Mode): GameState | null {
  const g = store.get<unknown>(`game:${mode}`, null);
  if (!isGameState(g) || g.mode !== mode) return null;
  return isDaily(mode) && replaced(g.number, g.moves) ? null : { ...g, defender: asDefender(g.defender) };
}

export function setGame(g: GameState): void {
  store.set(`game:${g.mode}`, g);
}

export function clearGame(mode: Mode): void {
  store.remove(`game:${mode}`);
}

// The last ランダム5問クイズ and the last ○×クイズドリル, for their result screens. They leave no other record
export interface LastQuiz {
  defender: string;
  questions: { opponent: string; move: string; ok: boolean; option?: string }[]; // option: ○×クイズドリル only
}

export function saveQuiz(quiz: Quiz, last: LastQuiz): void {
  store.set(`${quiz}-last`, last);
}

export function lastQuiz(quiz: Quiz): LastQuiz | null {
  const l = store.get<LastQuiz | null>(`${quiz}-last`, null);
  const ok = (q: Partial<LastQuiz["questions"][number]> | null) =>
    !!q && typeof q.opponent === "string" && typeof q.move === "string" && typeof q.ok === "boolean" && (quiz !== "ox" || typeof q.option === "string");
  return l && typeof l.defender === "string" && Array.isArray(l.questions) && l.questions.length > 0 && l.questions.every(ok) ? l : null;
}

// 特訓: per 自キャラ and opponent (README「キャラを選んで特訓」)
export interface TrainingRecord {
  answered: number;
  correct: number;
  perfect: boolean; // a full set answered without a miss, at least once
}

export interface LastTraining {
  defender: string;
  opponent: string;
  moves: string[]; // in play order
  marks: boolean[];
  full: boolean; // every move of the opponent, not a retry of the missed ones
}

type Book = Record<string, Record<string, TrainingRecord>>;

function isRecord(r: unknown): r is TrainingRecord {
  const x = r as Partial<TrainingRecord> | null;
  return !!x && Number.isInteger(x.answered) && Number.isInteger(x.correct) && typeof x.perfect === "boolean";
}

function book(): Book {
  const raw = store.get<unknown>("training", {});
  const out: Book = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [defender, mine] of Object.entries(raw)) {
    if (!mine || typeof mine !== "object") continue;
    // スティーブ was a 自キャラ per tool material until 2026-12-24: those records are one now
    const kept = (out[asDefender(defender)] ??= {});
    for (const [opponent, r] of Object.entries(mine as Record<string, unknown>)) {
      if (!isRecord(r)) continue;
      const k = kept[opponent];
      kept[opponent] = k ? { answered: k.answered + r.answered, correct: k.correct + r.correct, perfect: k.perfect || r.perfect } : r;
    }
  }
  return out;
}

export function trainingRecords(defender: string): Record<string, TrainingRecord> {
  return book()[defender] ?? {};
}

// Totals of a defender's 特訓, shown on the top and on 特訓の相手
export function trainingCounts(defender: string | null): { tried: number; perfect: number; answered: number; correct: number } {
  const records = Object.values(defender ? trainingRecords(defender) : {});
  const sum = (f: (r: TrainingRecord) => number) => records.reduce((n, r) => n + f(r), 0);
  return {
    tried: sum((r) => (r.answered > 0 ? 1 : 0)),
    perfect: sum((r) => (r.perfect ? 1 : 0)),
    answered: sum((r) => r.answered),
    correct: sum((r) => r.correct),
  };
}

export function saveTraining(last: LastTraining): void {
  const b = book();
  const mine = { ...(b[last.defender] ?? {}) };
  const prev = mine[last.opponent] ?? { answered: 0, correct: 0, perfect: false };
  const correct = last.marks.filter(Boolean).length;
  mine[last.opponent] = {
    answered: prev.answered + last.marks.length,
    correct: prev.correct + correct,
    perfect: prev.perfect || (last.full && correct === last.marks.length),
  };
  store.set("training", { ...b, [last.defender]: mine });
  store.set("training-last", last);
}

export function lastTraining(): LastTraining | null {
  const l = store.get<LastTraining | null>("training-last", null);
  return l && typeof l.opponent === "string" && Array.isArray(l.marks) && Array.isArray(l.moves) ? { ...l, defender: asDefender(l.defender) } : null;
}
