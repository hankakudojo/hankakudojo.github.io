import { test } from "node:test";
import assert from "node:assert/strict";
import { judge, type Candidate } from "./judge.ts";
import { chooseOptions } from "./question.ts";

const keys = Array.from({ length: 200 }, (_, i) => `test:${i}`);
const verdictsOf = (rows: [string, number, number][]) =>
  judge(rows.map(([id, frames, limit]): Candidate => ({ id, name: id, frames, limit })));

// limit 10 for all: frames <= 10 punish
const frames = [3, 6, 8, 9, 10, 11, 12, 14, 16, 19];
const verdicts = verdictsOf(frames.map((f, i) => [`o${i}`, f, 10]));

test("pinned: the same key gives the same question, across versions", () => {
  // Changing these means every player's past and current questions change: only do it on purpose
  const pinned = (key: string) => {
    const q = chooseOptions(verdicts, key);
    return [q.options.map((o) => o.id), q.answer];
  };
  assert.deepEqual(pinned("pin:a"), [["o3", "o4", "o5", "o6"], ["o3", "o4"]]);
  assert.deepEqual(pinned("pin:e"), [["o4", "o5", "o6", "o7"], ["o4"]]);
});

test("four options, in candidate order, the answer is the punishing ones", () => {
  for (const key of keys) {
    const q = chooseOptions(verdicts, key);
    assert.equal(q.options.length, 4);
    const idx = q.options.map((o) => Number(o.id.slice(1)));
    assert.deepEqual(idx, [...idx].sort((a, b) => a - b));
    assert.deepEqual(q.answer, q.options.filter((o) => o.frames <= 10).map((o) => o.id));
  }
});

test("options are the closest to the limit on each side", () => {
  for (const key of keys) {
    const q = chooseOptions(verdicts, key);
    const yes = q.options.filter((o) => o.punishes).map((o) => o.frames);
    const no = q.options.filter((o) => !o.punishes).map((o) => o.frames);
    assert.deepEqual(yes, [10, 9, 8, 6, 3].slice(0, yes.length).sort((a, b) => a - b));
    assert.deepEqual(no, [11, 12, 14, 16, 19].slice(0, no.length));
  }
});

test("when both sides exist, the number of punishing options varies over 1..3", () => {
  const counts = new Set(keys.map((key) => chooseOptions(verdicts, key).answer.length));
  assert.deepEqual([...counts].sort(), [1, 2, 3]);
});

test("all or none punish only when the data leaves no choice", () => {
  const allYes = verdictsOf([2, 3, 4, 5, 6, 7].map((f, i) => [`y${i}`, f, 10]));
  const oneNo = verdictsOf([2, 3, 4, 5, 6, 30].map((f, i) => [`m${i}`, f, 10]));
  const allNo = verdictsOf([12, 13, 14, 15, 16].map((f, i) => [`z${i}`, f, 10]));
  for (const key of keys) {
    assert.equal(chooseOptions(allYes, key).answer.length, 4);
    assert.equal(chooseOptions(oneNo, key).answer.length, 3); // the one non-punishing option is always shown
    assert.deepEqual(chooseOptions(allNo, key).answer, []);
  }
});

test("a punishing grab is never dropped for an aerial with the same frames", () => {
  // The grab's limit is 2F later, so at 10F the grab punishes and the aerial does not
  const mixed = verdictsOf([
    ["upb", 14, 8], ["nair", 10, 8], ["fair", 17, 8], ["uair", 10, 8], ["grab", 10, 10],
    ["jab", 14, 8], ["ftilt", 18, 8], ["dtilt", 22, 8],
  ]);
  for (const key of keys) {
    const q = chooseOptions(mixed, key);
    assert.deepEqual(q.answer, ["grab"]);
    assert.ok(q.options.some((o) => o.id === "uair" || o.id === "nair")); // same frames, other side
  }
});

test("a repeated margin gives way to a new one that is about as close, and which one shows varies by key", () => {
  // margins: 17, -1, -1, -1, -4, -4, -6, 3
  const dup = verdictsOf([5, 23, 23, 23, 26, 26, 28, 19].map((f, i) => [`d${i}`, f, 22]));
  const picked13 = new Set<string>();
  let farther = 0;
  for (const key of keys) {
    const q = chooseOptions(dup, key);
    assert.equal(q.options.length, 4);
    const near = q.options.filter((o) => o.frames === 23);
    assert.ok(near.length >= 1 && q.options.some((o) => o.frames === 19), key);
    if (q.options.some((o) => o.frames === 26)) farther++;
    near.forEach((o) => picked13.add(o.id));
  }
  assert.equal(picked13.size, 3);
  assert.ok(farther / keys.length > 0.8, `${farther}`);
});

test("fewer candidates than choices are all shown", () => {
  const few = verdictsOf([5, 5, 20].map((f, i) => [`f${i}`, f, 10]));
  assert.equal(chooseOptions(few, "k").options.length, 3);
  const two = verdictsOf([15, 16].map((f, i) => [`n${i}`, f, 10]));
  assert.deepEqual(chooseOptions(two, "k").answer, []);
  assert.deepEqual(chooseOptions([], "k"), { options: [], answer: [] });
});

test("a counterattack far from the limit does not change the question", () => {
  const more = verdictsOf([...frames.map((f, i): [string, number, number] => [`o${i}`, f, 10]), ["far", 40, 10]]);
  for (const key of keys) assert.deepEqual(chooseOptions(more, key), chooseOptions(verdicts, key));
});

test("a common counterattack is shown more often than a plain one at the same distance", () => {
  // o3 (common) and o3b share every frame; o0 is far below the limit, o9 far above it
  const rows: Candidate[] = [
    { id: "o0", name: "o0", frames: 3, limit: 10, priority: 2 },
    { id: "o3", name: "o3", frames: 9, limit: 10, priority: 2 },
    { id: "o3b", name: "o3b", frames: 9, limit: 10 },
    { id: "o5", name: "o5", frames: 11, limit: 10 },
    { id: "o6", name: "o6", frames: 12, limit: 10 },
    { id: "o7", name: "o7", frames: 13, limit: 10 },
    { id: "o8", name: "o8", frames: 14, limit: 10 },
    { id: "o9", name: "o9", frames: 20, limit: 10 },
  ];
  let main = 0, plain = 0, far = 0;
  for (const key of keys) {
    const ids = chooseOptions(judge(rows), key).options.map((o) => o.id);
    if (ids.includes("o3")) main++;
    if (ids.includes("o3b")) plain++;
    if (ids.includes("o0")) far++;
  }
  assert.ok(main > plain, `${main} vs ${plain}`);
  assert.ok(far > 0); // 7F under the limit, but common: still shown at times
});

test("with room to spare, a common counterattack comes before a plain one that is closer", () => {
  // 46F of time: everything lands, so what people use matters more than which one is slower
  const rows = [["usmash", 9, 3], ["nair", 6, 3], ["fair", 19, 0], ["drop_ftilt", 16, 1], ["drop_dtilt", 16, 1], ["drop_dsmash", 16, 1], ["drop_fsmash", 26, 2]]
    .map(([id, frames, priority]) => ({ id, name: id, frames, limit: 46, priority }) as Candidate);
  for (const key of keys) {
    const ids = chooseOptions(judge(rows), key).options.map((o) => o.id);
    for (const id of ["usmash", "nair", "drop_fsmash"]) assert.ok(ids.includes(id), `${key}: ${ids}`);
  }
});

test("common counterattacks near the limit are always shown, even at the same distance", () => {
  // The reported case: 空N 8F and つかみ 10F (limit 8F) both miss by 2F, and only one of them was shown
  const ness: Candidate[] = [
    ["usmash", 10, 6, 3], ["nair", 8, 6, 3], ["fair", 11, 6, 1], ["db", 10, 6, 1], ["grab", 10, 8, 2],
    ["drop_jab", 14, 6, 1], ["drop_ftilt", 18, 6, 1], ["drop_dtilt", 14, 6, 1], ["drop_fsmash", 32, 6, 2],
  ].map(([id, frames, limit, priority]) => ({ id, name: id, frames, limit, priority }) as Candidate);
  for (const key of keys) {
    const ids = chooseOptions(judge(ness), key).options.map((o) => o.id);
    for (const id of ["usmash", "nair", "grab"]) assert.ok(ids.includes(id), `${key}: ${ids}`);
    assert.ok(!ids.includes("drop_ftilt"), `${key}: ${ids}`); // 12F over the limit, with closer ones left
  }
});
