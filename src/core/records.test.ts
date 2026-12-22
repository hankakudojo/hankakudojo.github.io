import { test } from "node:test";
import assert from "node:assert/strict";
import { bestStreak, currentStreak, daysPlayed, fastestPerfect, perfectCount, type DailyLog } from "./records.ts";

const r = (marks: string, timeMs = 60_000) => ({ defender: "luigi", marks: [...marks].map((c) => c === "o"), timeMs });

// played #3..#6 and #9..#10
const log: DailyLog = {
  3: r("ooooo", 90_000),
  4: r("xoooo"),
  5: r("xxooo"),
  6: r("ooooo", 72_000),
  9: r("xxxxx"),
  10: r("oxoxo"),
};

test("the streak runs up to today, and today unplayed does not break it", () => {
  assert.equal(currentStreak(log, 10), 2);
  assert.equal(currentStreak(log, 11), 2); // today (#11) not played yet
  assert.equal(currentStreak(log, 12), 0); // #11 was missed
  assert.equal(currentStreak(log, 6), 4);
  assert.equal(currentStreak({}, 1), 0);
});

test("the longest streak", () => {
  assert.equal(bestStreak(log), 4);
  assert.equal(bestStreak({}), 0);
  assert.equal(bestStreak({ 7: r("o"), 2: r("o") }), 1);
});

test("days played, perfect games and the fastest perfect time", () => {
  assert.equal(daysPlayed(log), 6);
  assert.equal(daysPlayed({}), 0);
  assert.equal(perfectCount(log), 2);
  assert.equal(fastestPerfect(log), 72_000);
  assert.equal(fastestPerfect({ 1: r("xoooo", 1000) }), null);
});
