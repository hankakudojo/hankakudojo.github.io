import { test } from "node:test";
import assert from "node:assert/strict";
import { mulberry32 } from "../../core/random.ts";
import { data } from "./fixture.ts";
import { oxPicks, OX_COUNT } from "./ox.ts";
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
