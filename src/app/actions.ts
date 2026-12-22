// Starting and finishing games
import { marksOf, startGame, type GameState } from "../core/game.ts";
import { dailyQuestions, movesOf, trainingQuestions } from "../titles/ssbu/question.ts";
import { chosenDefender, data } from "./context.ts";
import { go } from "./nav.ts";
import { clearGame, getGame, resultOf, saveDaily, saveTraining, setGame } from "./state.ts";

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

// Record a finished game and show its result in place of the game
export function finishGame(g: GameState): void {
  const marks = marksOf(g);
  if (g.mode === "daily") {
    saveDaily(g.number, { opponent: g.opponent, defender: g.defender, marks, timeMs: g.elapsedMs });
    clearGame("daily");
    go({ name: "result", number: g.number }, { replace: true });
  } else {
    const full = movesOf(data, g.opponent).every((m) => g.moves.includes(m.id));
    saveTraining({ defender: g.defender, opponent: g.opponent, moves: g.moves, marks, full });
    clearGame("training");
    go({ name: "train-result" }, { replace: true });
  }
}
