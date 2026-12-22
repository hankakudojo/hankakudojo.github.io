import assert from "node:assert/strict";
import { test } from "node:test";
import { ssbu } from "../titles/ssbu/config.ts";
import { comboAt, RANKS, standing } from "./rank.ts";

test("段位は正解の数が増える順に並び、入門から十段まで続く", () => {
  assert.equal(RANKS[0]?.from, 0);
  assert.equal(RANKS.at(-1)?.name, "十段");
  RANKS.slice(1).forEach((r, i) => assert.ok(r.from > RANKS[i]!.from && Number.isFinite(r.from), r.name));
});

test("ちょうどの数で上がり、次までの残りを数える", () => {
  assert.equal(standing(0).rank.name, "入門");
  assert.equal(standing(4).left, 1);
  assert.equal(standing(5).rank.name, "十級");
  assert.equal(standing(5).progress, 0);
  assert.deepEqual([standing(199).rank.name, standing(200).rank.name], ["一級", "初段"]);
});

test("十段の先はない", () => {
  const s = standing(9999);
  assert.deepEqual([s.rank.name, s.next, s.left, s.progress], ["十段", null, 0, 1]);
});

test("エキスパートモードが開く数で帯の色が変わる", () => {
  assert.deepEqual([standing(ssbu.expertAt - 1).rank.belt, standing(ssbu.expertAt).rank.belt], ["white", "yellow"]);
});

test("連続正解は、まちがいと未解答で途切れる", () => {
  assert.equal(comboAt([true, true, true, null], 2), 3);
  assert.equal(comboAt([true, false, true], 2), 1);
  assert.equal(comboAt([true, false], 1), 0);
});
