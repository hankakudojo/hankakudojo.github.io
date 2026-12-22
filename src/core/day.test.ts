import { test } from "node:test";
import assert from "node:assert/strict";
import { puzzleDate, puzzleNumber, msUntilNextPuzzle } from "./day.ts";

const START = "2027-01-01";

test("#1 starts at 0:00 JST on the start date", () => {
  assert.equal(puzzleNumber(new Date("2026-12-31T14:59:59.999Z"), START), 0); // 23:59 JST the day before
  assert.equal(puzzleNumber(new Date("2026-12-31T15:00:00Z"), START), 1); // 0:00 JST
  assert.equal(puzzleNumber(new Date("2027-01-01T14:59:59Z"), START), 1); // 23:59 JST
  assert.equal(puzzleNumber(new Date("2027-01-01T15:00:00Z"), START), 2);
});

test("counts across month and year ends", () => {
  assert.equal(puzzleNumber(new Date("2027-02-01T03:00:00Z"), START), 32);
  assert.equal(puzzleNumber(new Date("2028-01-01T03:00:00Z"), START), 366);
});

test("time left until the next puzzle", () => {
  assert.equal(msUntilNextPuzzle(new Date("2027-01-01T14:00:00Z")), 3_600_000); // 23:00 JST
  assert.equal(msUntilNextPuzzle(new Date("2027-01-01T15:00:00Z")), 86_400_000); // 0:00 JST
});

test("the date of a puzzle, in Japan time", () => {
  assert.deepEqual(puzzleDate(1, START), { month: 1, day: 1, weekday: "金" });
  assert.deepEqual(puzzleDate(32, START), { month: 2, day: 1, weekday: "月" });
  assert.deepEqual(puzzleDate(12, "2026-12-13"), { month: 12, day: 24, weekday: "木" });
});

test("rejects a malformed start date", () => {
  assert.throws(() => puzzleNumber(new Date(), "2027/01/01"), /YYYY-MM-DD/);
});
