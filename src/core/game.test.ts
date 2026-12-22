import { test } from "node:test";
import assert from "node:assert/strict";
import { advance, answeredCount, isGameState, marksOf, opponentOf, sameSet, startGame, submit } from "./game.ts";

const setup = {
  mode: "daily" as const,
  number: 12,
  opponent: "mario",
  defender: "luigi",
  moves: ["ftilt", "fair"],
  options: [["upb", "grab"], ["nair", "grab"]],
};

test("time counts while a question is shown and stops for the explanation", () => {
  let g = startGame(setup, 1_000);
  g = submit(g, ["upb"], ["upb"], 6_000); // 5 s on question 1
  assert.equal(g.phase, "explain");
  assert.equal(g.elapsedMs, 5_000);
  g = advance(g, 60_000); // 54 s reading the explanation: not counted
  assert.equal(g.shownAt, 60_000);
  g = submit(g, [], ["grab"], 63_000); // 3 s, answered 確定なし
  assert.equal(g.elapsedMs, 8_000);
  assert.deepEqual(marksOf(g), [true, false]);
  assert.deepEqual(g.picks, [["upb"], []]);
  assert.equal(advance(g, 70_000).phase, "done");
});

test("a closed tab keeps counting, and a clock set back counts as 0", () => {
  const g = startGame(setup, 1_000);
  assert.equal(submit(g, [], [], 3_600_000 + 1_000).elapsedMs, 3_600_000);
  assert.equal(submit(g, [], [], 0).elapsedMs, 0);
});

test("steps out of order are ignored", () => {
  const g = startGame(setup, 0);
  assert.equal(advance(g, 1), g);
  const answered = submit(g, [], [], 1);
  assert.equal(submit(answered, ["upb"], [], 2), answered);
});

test("answers compare as sets", () => {
  assert.ok(sameSet(["a", "b"], ["b", "a"]));
  assert.ok(sameSet([], []));
  assert.ok(!sameSet(["a"], ["a", "b"]));
});

test("a saved game is checked before it is trusted", () => {
  assert.ok(isGameState(startGame(setup, 0)));
  assert.ok(!isGameState(null));
  assert.ok(!isGameState({ ...startGame(setup, 0), options: [["upb"]] }));
  assert.ok(!isGameState({ ...startGame(setup, 0), index: 5 }));
});

test("ランダム5問クイズ has an opponent for each question", () => {
  const g = startGame({ ...setup, mode: "random", number: 0, opponent: "", opponents: ["mario", "fox"] }, 0);
  assert.ok(isGameState(g));
  assert.equal(opponentOf(g), "mario");
  assert.equal(opponentOf(advance(submit(g, [], [], 1), 2)), "fox");
  assert.equal(opponentOf(startGame(setup, 0)), "mario");
  assert.ok(!isGameState({ ...g, opponents: ["mario"] }));
  assert.ok(!isGameState({ ...g, opponents: undefined }));
});

test("○×クイズドリル: ○ picks the counterattack asked about, × picks nothing", () => {
  const g = startGame({ ...setup, mode: "ox", number: 0, opponent: "", opponents: ["mario", "fox"], options: [["upb"], ["grab"]] }, 0);
  assert.ok(isGameState(g));
  assert.ok(!isGameState({ ...g, opponents: undefined }));
  assert.deepEqual([submit(g, ["upb"], ["upb"], 1).marks[0], submit(g, [], ["upb"], 1).marks[0]], [true, false]);
  assert.deepEqual([submit(g, ["upb"], [], 1).marks[0], submit(g, [], [], 1).marks[0]], [false, true]);
});

test("a saved game with a broken field is refused", () => {
  const g = startGame({ mode: "daily", number: 3, opponent: "mario", defender: "luigi", moves: ["ftilt", "dtilt"], options: [["upb"], ["grab"]] }, 1000);
  assert.ok(isGameState(g));
  assert.ok(isGameState({ ...g, mode: "daily-ox" }));
  for (const broken of [
    { ...g, number: "<b>3</b>" },
    { ...g, index: 0.5 },
    { ...g, marks: "xx" },
    { ...g, elapsedMs: undefined },
    { ...g, options: [["upb"], [1]] },
  ]) assert.equal(isGameState(broken), false);
});

test("answered questions are counted, right or wrong", () => {
  let g = startGame(setup, 1_000);
  assert.equal(answeredCount(g), 0);
  g = submit(g, ["upb"], ["grab"], 2_000);
  assert.equal(answeredCount(g), 1);
});
