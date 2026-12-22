// Starting and finishing games
import { isDaily, marksOf, startGame, type Daily, type GameState, type Quiz } from "../core/game.ts";
import { oxDaily, oxPicks } from "../titles/ssbu/ox.ts";
import { dailyQuestions, findMove, movesOf, randomMoves, randomQuestions, trainingQuestions } from "../titles/ssbu/question.ts";
import type { Move } from "../titles/ssbu/rules.ts";
import { chosenDefender, data } from "./context.ts";
import { backTo, go } from "./nav.ts";
import { clearGame, countRandomCorrect, getGame, resultOf, saveDaily, saveQuiz, saveTraining, setGame, type LastQuiz } from "./state.ts";
import { countEvent } from "./visits.ts";

// The game of 今日のお題 #n in progress, if any
export function savedDaily(mode: Daily, n: number): GameState | null {
  const g = getGame(mode);
  return g && g.number === n && g.opponent === data.schedule[n - 1]?.opponent ? g : null;
}

// 今日のお題 #n: show its result when done, resume it, choose 自キャラ if there is none yet, or explain it before the
// start. In progress as another fighter, the explanation offers to go on as that one
export function openDaily(mode: Daily, n: number, opts: { replace?: boolean } = {}): void {
  if (resultOf(mode, n, data.schedule[n - 1]?.opponent ?? "")) return go({ name: "result", number: n, daily: mode }, opts);
  const defender = chosenDefender();
  const saved = savedDaily(mode, n);
  if (saved && (!defender || saved.defender === defender)) go({ name: "play", mode }, opts);
  else if (!defender) go({ name: "char", then: { kind: mode } }, opts);
  else go({ name: "intro", daily: mode }, opts);
}

// Start #n from question 1, in place of the explanation, with the choices fixed now.
// A game in progress as another fighter is replaced: answers and time start over
export function startDaily(mode: Daily, n: number, defender: string): void {
  const puzzle = data.schedule[n - 1];
  if (!puzzle) return;
  const options =
    mode === "daily-ox"
      ? oxDaily(data, puzzle, defender).map((p) => [p.option])
      : dailyQuestions(data, puzzle, defender).map((q) => q.options.map((o) => o.id));
  setGame(
    startGame(
      {
        mode,
        number: n,
        opponent: puzzle.opponent,
        defender,
        moves: puzzle.moves,
        options,
      },
      Date.now(),
    ),
  );
  go({ name: "play", mode }, { replace: true });
}

// 特訓 against an opponent: choose 自キャラ if there is none yet, then explain it before the start
export function openTraining(opponent: string, opts: { replace?: boolean } = {}): void {
  if (chosenDefender()) go({ name: "intro", opponent }, opts);
  else go({ name: "char", then: { kind: "train", opponent } }, opts);
}

// A 特訓 set, in place of the explanation or the last result: every move of the opponent,
// or only the given ones (retrying the missed)
export function startTraining(opponent: string, defender: string, moveIds?: readonly string[]): void {
  const questions = trainingQuestions(data, opponent, defender, Math.random, moveIds);
  if (!questions.length) return;
  setGame(
    startGame(
      {
        mode: "training",
        number: 0,
        opponent,
        defender,
        moves: questions.map((q) => q.move.id),
        options: questions.map((q) => q.options.map((o) => o.id)),
      },
      Date.now(),
    ),
  );
  go({ name: "play", mode: "training" }, { replace: true });
}

// ランダム5問クイズ and ○×クイズドリル: choose 自キャラ if there is none yet, go on with one in progress, or explain it before the start
export function openQuiz(quiz: Quiz, opts: { replace?: boolean } = {}): void {
  const defender = chosenDefender();
  if (!defender) go({ name: "char", then: { kind: quiz } }, opts);
  else if (getGame(quiz)?.defender === defender) go({ name: "play", mode: quiz }, opts);
  else go({ name: "intro", quiz }, opts);
}

// New questions, or the given ones (retrying the missed), in place of the explanation or the last result
export function startQuiz(quiz: Quiz, defender: string, again?: LastQuiz["questions"]): void {
  let moves: Move[];
  let options: string[][];
  if (quiz === "ox") {
    const picks = again ? again.map((q) => ({ move: findMove(data, q.opponent, q.move), option: q.option ?? "" })) : oxPicks(data, defender, Math.random);
    moves = picks.map((p) => p.move);
    options = picks.map((p) => [p.option]);
  } else {
    moves = again ? again.map((q) => findMove(data, q.opponent, q.move)) : randomMoves(data, Math.random);
    options = randomQuestions(data, moves, defender, Math.random).map((q) => q.options.map((o) => o.id));
  }
  if (!moves.length) return;
  setGame(
    startGame(
      { mode: quiz, number: 0, opponent: "", opponents: moves.map((m) => m.fighter), defender, moves: moves.map((m) => m.id), options, ...(again ? { retry: true as const } : {}) },
      Date.now(),
    ),
  );
  go({ name: "play", mode: quiz }, { replace: true });
}

// クイズを終了: back to the top, with nothing left to resume
export function endQuiz(quiz: Quiz): void {
  clearGame(quiz);
  backTo({ name: "top" });
}

// The answered questions of a 特訓 set count for the record, whether or not it was played to the end
function recordTraining(g: GameState): void {
  const answered = g.moves.flatMap((id, i) => (g.marks[i] === null ? [] : [{ id, ok: g.marks[i] === true }]));
  clearGame("training");
  if (!answered.length) return;
  const moves = answered.map((a) => a.id);
  const full = movesOf(data, g.opponent).every((m) => moves.includes(m.id));
  saveTraining({ defender: g.defender, opponent: g.opponent, moves, marks: answered.map((a) => a.ok), full });
}

// 特訓を終了, at any point of a set: back to the opponents, with nothing left to resume
export function endTraining(): void {
  const g = getGame("training");
  if (g) recordTraining(g);
  backTo({ name: "train" });
}

// Right answers the game just finished has added to 段位, for the result to show once
let gained = 0;
export function takeGain(): number {
  const n = gained;
  gained = 0;
  return n;
}

// Record a finished game and show its result in place of the game
export function finishGame(g: GameState): void {
  countEvent(`finish-${g.mode}`);
  // a retry of the missed ones counts in 特訓 only, where it is on record
  const counts = !g.retry;
  gained = counts ? marksOf(g).filter(Boolean).length : 0;
  if (g.mode === "random" && counts) countRandomCorrect(gained);
  if (isDaily(g.mode)) {
    saveDaily(g.mode, g.number, { opponent: g.opponent, moves: g.moves, defender: g.defender, marks: marksOf(g), timeMs: g.elapsedMs });
    clearGame(g.mode);
    go({ name: "result", number: g.number, daily: g.mode }, { replace: true });
  } else if (g.mode === "training") {
    recordTraining(g);
    go({ name: "train-result" }, { replace: true });
  } else {
    const option = (i: number) => (g.mode === "ox" ? { option: g.options[i]?.[0] ?? "" } : {});
    saveQuiz(g.mode, { defender: g.defender, questions: g.moves.map((move, i) => ({ opponent: g.opponents?.[i] ?? "", move, ok: g.marks[i] === true, ...option(i) })) });
    clearGame(g.mode);
    go({ name: `${g.mode}-result` }, { replace: true });
  }
}
