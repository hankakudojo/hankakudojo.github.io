import { test } from "node:test";
import assert from "node:assert/strict";
import { mulberry32 } from "../../core/random.ts";
import { judge } from "../../punish/judge.ts";
import type { SsbuData } from "./data.ts";
import { data } from "./fixture.ts";
import { dailyQuestions, trainingQuestions } from "./question.ts";
import { candidates, oosFrames } from "./rules.ts";

const defenders = [...data.oos.keys()];

test("every puzzle gives every 自キャラ five valid questions", () => {
  let total = 0, mixed = 0, none = 0;
  for (const puzzle of data.schedule) {
    for (const d of defenders) {
      const qs = dailyQuestions(data, puzzle, d);
      assert.equal(qs.length, 5);
      for (const q of qs) {
        const at = `#${puzzle.number} ${q.move.id} vs ${d}`;
        const all = judge(candidates(q.move, q.attacker, q.defender, data.oos.get(d) ?? []));
        assert.equal(q.options.length, Math.min(5, all.length), at);
        assert.deepEqual(q.answer, q.options.filter((o) => o.frames <= o.limit).map((o) => o.id), at);
        // a side that exists in the data is always shown
        if (all.some((v) => v.punishes)) assert.ok(q.answer.length > 0, at);
        if (all.some((v) => !v.punishes)) assert.ok(q.answer.length < q.options.length, at);
        total++;
        if (q.answer.length === 0) none++;
        else if (q.answer.length < q.options.length) mixed++;
      }
    }
  }
  // README「1 日 5 技の選び方」: most questions mix both sides (70.3% with the current data)
  assert.ok(mixed / total >= 0.65, `mixed ${mixed / total}`);
  assert.ok(none / total <= 0.25, `確定なし ${none / total}`);
});

test("a data fix to one counterattack only changes questions that show it", () => {
  // Otherwise a fix published mid-day would hand players with the same 自キャラ different questions
  const edits: [string, (o: { startup: number }) => number][] = [
    ["nair", (o) => o.startup + 1],
    ["grab", (o) => Math.max(1, o.startup - 2)],
    ["drop_fsmash", (o) => o.startup + 50],
  ];
  for (const [id, startup] of edits) {
    const oos = new Map(defenders.map((d) => [d, (data.oos.get(d) ?? []).map((o) => (o.id === id ? { ...o, startup: startup(o) } : o))]));
    const changed: SsbuData = { ...data, oos };
    for (const puzzle of data.schedule.slice(0, 20)) {
      for (const d of defenders) {
        const before = dailyQuestions(data, puzzle, d), after = dailyQuestions(changed, puzzle, d);
        before.forEach((q, i) => {
          const a = q.options.map((o) => o.id), b = after[i]?.options.map((o) => o.id) ?? [];
          if (!a.includes(id) && !b.includes(id)) assert.deepEqual(b, a, `${id}: #${puzzle.number} ${q.move.id} vs ${d}`);
        });
      }
    }
  }
});

test("the fastest guard cancel and an ordinary grab are common (main) for every fighter", () => {
  for (const [d, options] of data.oos) {
    const jumpsquat = data.fighters.get(d)?.jumpsquat ?? 3;
    const cancels = options.filter((o) => o.type !== "drop" && o.type !== "grab");
    const fastest = Math.min(...cancels.map((o) => oosFrames(o, jumpsquat)));
    assert.ok(cancels.some((o) => o.main && oosFrames(o, jumpsquat) === fastest), d);
    for (const o of options) if (o.type === "grab" && o.startup <= 8) assert.ok(o.main, `${d} grab`);
  }
});

test("training covers every move of the opponent once", () => {
  const qs = trainingQuestions(data, "mario", "luigi", mulberry32(3));
  const ids = data.moves.filter((m) => m.fighter === "mario").map((m) => m.id);
  assert.deepEqual(qs.map((q) => q.move.id).sort(), [...ids].sort());
});

test("a 自キャラ without counterattacks is an error, not an empty question", () => {
  const p = data.schedule[0];
  assert.ok(p);
  const empty: SsbuData = { ...data, oos: new Map() };
  assert.throws(() => dailyQuestions(empty, p, "mario"), /no counterattacks/);
});
