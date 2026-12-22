import { test } from "node:test";
import assert from "node:assert/strict";
import { puzzleNumber } from "../../core/day.ts";
import { ssbu } from "./config.ts";
import { data } from "./fixture.ts";

test("every CSV parses with valid values", () => {
  assert.equal(data.fighters.size, 89);
  assert.ok(data.moves.length > 0);
  assert.ok(data.oos.size > 0);
});

test("moves and counterattacks belong to known fighters, without duplicates", () => {
  const seen = new Set<string>();
  for (const m of data.moves) {
    assert.ok(data.fighters.has(m.fighter), `moves.csv: unknown fighter ${m.fighter}`);
    const key = `${m.fighter}:${m.id}`;
    assert.ok(!seen.has(key), `moves.csv: duplicate ${key}`);
    seen.add(key);
  }
  for (const [id, opts] of data.oos) {
    assert.ok(data.fighters.has(id), `oos.csv: unknown fighter ${id}`);
    assert.equal(new Set(opts.map((o) => o.id)).size, opts.length, `oos.csv: duplicate option for ${id}`);
  }
});

test("the schedule is numbered 1, 2, 3 ... and uses existing moves", () => {
  data.schedule.forEach((p, i) => {
    assert.equal(p.number, i + 1);
    for (const id of p.moves) {
      assert.ok(data.moves.some((m) => m.fighter === p.opponent && m.id === id), `schedule #${p.number}: ${p.opponent} ${id}`);
    }
  });
  data.schedule.slice(1).forEach((p, i) => {
    assert.notEqual(p.opponent, data.schedule[i]?.opponent, `schedule #${p.number}: same opponent two days in a row`);
  });
});

test(`the schedule covers at least ${ssbu.scheduleDaysAhead} days beyond today`, () => {
  const today = Math.max(puzzleNumber(new Date(), ssbu.start), 0);
  const left = data.schedule.length - today;
  assert.ok(left >= ssbu.scheduleDaysAhead, `only ${left} days left in schedule.csv: extend it with scripts/make-schedule.mjs`);
});
