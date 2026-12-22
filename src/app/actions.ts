// Starting and finishing games
import { marksOf, startGame, type GameState } from "../core/game.ts";
import { dailyQuestions, findMove, movesOf, randomMoves, randomQuestions, trainingQuestions } from "../titles/ssbu/question.ts";
import { chosenDefender, data } from "./context.ts";
import { backTo, go } from "./nav.ts";
import { clearGame, getGame, resultOf, saveDaily, saveRandom, saveTraining, setGame } from "./state.ts";
import { countEvent } from "./visits.ts";

// 今日のお題 #n: show its result when done, resume it, or explain it before the start
export function openDaily(n: number, defender: string, opts: { replace?: boolean } = {}): void {
  const opponent = data.schedule[n - 1]?.opponent ?? "";
  if (resultOf(n, opponent)) return go({ name: "result", number: n }, opts);
  const saved = getGame("daily");
  if (saved && saved.number === n && saved.opponent === opponent && saved.defender === defender) return go({ name: "play", mode: "daily" }, opts);
  go({ name: "intro" }, opts);
}

// Start #n from question 1, in place of the explanation, with the 5 choices fixed now.
// A game in progress as another fighter is replaced: answers and time start over
export function startDaily(n: number, defender: string): void {
  const puzzle = data.schedule[n - 1];
  if (!puzzle) return;
  const questions = dailyQuestions(data, puzzle, defender);
  setGame(
    startGame(
      {
        mode: "daily",
        number: n,
        opponent: puzzle.opponent,
        defender,
        moves: puzzle.moves,
        options: questions.map((q) => q.options.map((o) => o.id)),
      },
      Date.now(),
    ),
  );
  go({ name: "play", mode: "daily" }, { replace: true });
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

// ランダム5問クイズ: choose 自キャラ if there is none yet, go on with one in progress, or explain it before the start
export function openRandom(opts: { replace?: boolean } = {}): void {
  const defender = chosenDefender();
  if (!defender) go({ name: "char", then: { kind: "random" } }, opts);
  else if (getGame("random")?.defender === defender) go({ name: "play", mode: "random" }, opts);
  else go({ name: "intro", random: true }, opts);
}

// Five new questions, or the given ones (retrying the missed), in place of the explanation or the last result
export function startRandom(defender: string, again?: readonly { opponent: string; move: string }[]): void {
  const moves = again ? again.map((q) => findMove(data, q.opponent, q.move)) : randomMoves(data, Math.random);
  const questions = randomQuestions(data, moves, defender, Math.random);
  if (!questions.length) return;
  setGame(
    startGame(
      {
        mode: "random",
        number: 0,
        opponent: "",
        opponents: moves.map((m) => m.fighter),
        defender,
        moves: moves.map((m) => m.id),
        options: questions.map((q) => q.options.map((o) => o.id)),
      },
      Date.now(),
    ),
  );
  go({ name: "play", mode: "random" }, { replace: true });
}

// クイズを終了: back to the top, with nothing left to resume
export function endRandom(): void {
  clearGame("random");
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

// Record a finished game and show its result in place of the game
export function finishGame(g: GameState): void {
  countEvent(`finish-${g.mode}`);
  if (g.mode === "daily") {
    saveDaily(g.number, { opponent: g.opponent, moves: g.moves, defender: g.defender, marks: marksOf(g), timeMs: g.elapsedMs });
    clearGame("daily");
    go({ name: "result", number: g.number }, { replace: true });
  } else if (g.mode === "random") {
    saveRandom({ defender: g.defender, questions: g.moves.map((move, i) => ({ opponent: g.opponents?.[i] ?? "", move, ok: g.marks[i] === true })) });
    clearGame("random");
    go({ name: "random-result" }, { replace: true });
  } else {
    recordTraining(g);
    go({ name: "train-result" }, { replace: true });
  }
}
