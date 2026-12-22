import { test } from "node:test";
import assert from "node:assert/strict";
import { mulberry32, seedOf, shuffle } from "./random.ts";

test("mulberry32 is pinned: changing it changes every puzzle", () => {
  const r = mulberry32(42);
  assert.deepEqual([r(), r(), r()], [0.6011037519201636, 0.44829055899754167, 0.8524657934904099]);
});

test("the same seed gives the same sequence in [0, 1)", () => {
  const a = mulberry32(42), b = mulberry32(42);
  for (let i = 0; i < 100; i++) {
    const x = a();
    assert.equal(x, b());
    assert.ok(x >= 0 && x < 1);
  }
  assert.notEqual(mulberry32(1)(), mulberry32(2)());
});

test("seedOf is FNV-1a over UTF-8", () => {
  assert.equal(seedOf(""), 0x811c9dc5);
  assert.equal(seedOf("a"), 0xe40c292c);
  assert.notEqual(seedOf("ssbu:12:ftilt:mario"), seedOf("ssbu:12:ftilt:luigi"));
});

test("shuffle returns a permutation and leaves the input alone", () => {
  const input = [1, 2, 3, 4, 5, 6, 7, 8];
  const out = shuffle(input, mulberry32(7));
  assert.deepEqual([...out].sort((x, y) => x - y), input);
  assert.deepEqual(input, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(shuffle(input, mulberry32(7)), out);
});
