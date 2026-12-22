import { test } from "node:test";
import assert from "node:assert/strict";
import { mulberry32 } from "../../core/random.ts";
import { data } from "./fixture.ts";
import { oxDaily, oxPicks, OX_COUNT } from "./ox.ts";
import { questionWithOptions } from "./question.ts";
import { priority } from "./rules.ts";

test("every 自キャラ gets ten questions about what matters most", () => {
  let total = 0, yes = 0, main = 0;
  const margins = new Set<number>();
  for (const [d, options] of data.oos) {
    for (let seed = 0; seed < 30; seed++) {
      const picks = oxPicks(data, d, mulberry32(seed));
      assert.equal(picks.length, OX_COUNT, d);
      assert.equal(new Set(picks.map((p) => p.move.fighter)).size, OX_COUNT, d); // ten opponents
      let right = 0;
      for (const { move, option } of picks) {
        const at = `${d} ${option} vs ${move.fighter} ${move.id}`;
        const q = questionWithOptions(data, move.fighter, move.id, d, [option]);
        const [v] = q.options;
        const o = options.find((x) => x.id === option);
        assert.ok(v && o && q.options.length === 1, at);
        assert.ok(move.use >= 2 && priority(o) >= 2, at);
        margins.add(v.margin);
        assert.ok(v.margin <= 5 && v.margin >= -6, `${at}: too obvious (${v.margin})`);
        assert.ok(!(o.missesShort && q.attacker.short), at);
        assert.deepEqual(q.answer, v.punishes ? [option] : [], at);
        total++;
        if (v.punishes) { yes++; right++; }
        if (move.use === 3) main++;
      }
      assert.ok(right >= 3 && right <= 7, `${d} ${seed}: ${right} of ${OX_COUNT} are ○`);
    }
  }
  assert.deepEqual([...margins].sort((a, b) => a - b), [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]); // just in time and 1F short included
  assert.ok(Math.abs(yes / total - 0.5) < 0.05, `○ ${yes / total}`);
  assert.ok(main / total >= 0.4, `主力 ${main / total}`);
});

test("the main counterattacks take turns", () => {
  for (const d of ["ness", "mario", "ganondorf"]) {
    const ids = new Set(oxPicks(data, d, mulberry32(1)).map((p) => p.option));
    assert.ok(ids.size >= 4, `${d}: ${[...ids]}`);
  }
});

test("今日のお題 in ○× asks about the moves of the day, the same for everyone", () => {
  let days = 0, close = 0, oneSided = 0, uneven = 0;
  for (const puzzle of data.schedule) {
    for (const [d, options] of data.oos) {
      const picks = oxDaily(data, puzzle, d);
      const at = `#${puzzle.number} ${d}`;
      assert.deepEqual(picks.map((p) => p.move.id), puzzle.moves, at);
      let yes = 0;
      for (const { move, option } of picks) {
        const [v] = questionWithOptions(data, puzzle.opponent, move.id, d, [option]).options;
        const o = options.find((x) => x.id === option);
        assert.ok(v && o && priority(o) >= 2, `${at} ${move.id}`);
        if (v.punishes) yes++;
        if (v.margin <= 5 && v.margin >= -6) close++;
      }
      days++;
      if (yes === 0 || yes === 5) oneSided++;
      if (yes < 2 || yes > 3) uneven++;
    }
  }
  assert.ok(close / (days * 5) >= 0.8, `close ${close / (days * 5)}`);
  assert.ok(oneSided / days <= 0.02, `one-sided ${oneSided / days}`);
  assert.ok(uneven / days <= 0.2, `uneven ${uneven / days}`);
  const [first] = data.schedule;
  assert.ok(first);
  assert.deepEqual(oxDaily(data, first, "ness"), oxDaily(data, first, "ness"));
});
