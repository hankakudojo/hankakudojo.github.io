import { test } from "node:test";
import assert from "node:assert/strict";
import { judge } from "../../punish/judge.ts";
import { data } from "./fixture.ts";
import { advantage, candidates, oosFrames, punishLimit, shieldstun, type Fighter, type Move } from "./rules.ts";

function fighter(id: string): Fighter {
  const f = data.fighters.get(id);
  assert.ok(f, id);
  return f;
}
function move(fighterId: string, id: string): Move {
  const m = data.moves.find((x) => x.fighter === fighterId && x.id === id);
  assert.ok(m, `${fighterId} ${id}`);
  return m;
}

test("shieldstun: 0.8 x fresh damage (x1.05) x type + 2, rounded down, capped at 60", () => {
  assert.equal(shieldstun(6, "ground"), 7); // 6.8 from the base damage, 7.04 fresh
  assert.equal(shieldstun(7, "ground"), 7);
  assert.equal(shieldstun(17.7, "smash"), 12);
  assert.equal(shieldstun(12, "aerial"), 5);
  assert.equal(shieldstun(100, "ground"), 60);
});

test("on-shield advantage of Mario's moves", () => {
  assert.equal(advantage(move("mario", "ftilt")), -13);
  assert.equal(advantage(move("mario", "utilt")), -18);
  assert.equal(advantage(move("mario", "fsmash")), -20);
  assert.equal(advantage(move("mario", "fair")), -12); // aerial: shieldstun - landing lag
});

test("a fresh move is 1F safer where the bonus crosses a frame (UFD: Joker's moves without Arsene)", () => {
  assert.equal(advantage(move("joker", "ftilt")), -15);
  assert.equal(advantage(move("joker", "dashattack")), -23);
  assert.equal(advantage(move("joker", "fsmash")), -21);
  assert.equal(advantage(move("joker", "usmash")), -32);
  assert.equal(advantage(move("joker", "dsmash")), -24);
});

test("ネス's 空後 is -4 on shield, as checked in the game", () => {
  assert.equal(advantage(move("ness", "bair")), -4); // -5 from the base damage
});

test("grabs get later limits: +2F, +3F against Bayonetta and Mythra", () => {
  const grab = { type: "grab" as const };
  assert.equal(punishLimit(grab, 10, fighter("mario")), 12);
  assert.equal(punishLimit(grab, 10, fighter("kazuya")), 12); // spot dodge from frame 3
  assert.equal(punishLimit(grab, 10, fighter("bayonetta")), 13);
  assert.equal(punishLimit(grab, 10, fighter("mythra")), 13);
  assert.equal(punishLimit({ type: "aerial" }, 10, fighter("bayonetta")), 10);
});

test("Pikachu ftilt against Mario (the OG image example)", () => {
  const rows = judge(candidates(move("pikachu", "ftilt"), fighter("pikachu"), fighter("mario"), data.oos.get("mario") ?? []));
  const by = (id: string) => rows.find((r) => r.id === id);
  assert.deepEqual([by("usmash")?.frames, by("usmash")?.limit, by("usmash")?.punishes], [11, 13, true]); // 9F is behind him
  assert.equal(by("uair"), undefined); // up air is not an option
  assert.deepEqual([by("grab")?.frames, by("grab")?.limit, by("grab")?.punishes], [10, 15, true]);
  assert.deepEqual([by("drop_jab")?.frames, by("drop_jab")?.margin, by("drop_jab")?.punishes], [13, 0, true]);
  assert.deepEqual([by("drop_ftilt")?.frames, by("drop_ftilt")?.punishes], [16, false]);
});

test("a command grab from a jump: jumpsquat + startup, escaped only by spot dodge", () => {
  const sb = { type: "cmdgrab" as const, startup: 6 };
  assert.equal(oosFrames(sb, 3), 9);
  assert.equal(punishLimit(sb, 10, fighter("mario")), 12); // spot dodge from frame 3
  assert.equal(punishLimit(sb, 10, fighter("bayonetta")), 15); // a jump does not escape it: spot dodge from frame 6
});

test("what players asked for is offered, though 上スマ is faster and hits harder", () => {
  for (const [d, id, frames] of [["ice_climbers", "sb", 13], ["diddy_kong", "upb", 8]] as const) {
    const o = data.oos.get(d)?.find((x) => x.id === id);
    assert.ok(o, d);
    assert.deepEqual([oosFrames(o, 3), o.freq, o.better], [frames, 1, []]);
  }
});

test("a held item is thrown straight out of shield, and dropped from a jump (UFD: Item Throw 7F, Jump+Z-Drop 4F)", () => {
  const diddy = data.oos.get("diddy_kong") ?? [];
  const frames = (id: string) => diddy.filter((o) => o.id === id).map((o) => [oosFrames(o, 3), o.freq, o.max]);
  assert.deepEqual([frames("item_throw"), frames("item_drop")], [[[7, 1, false]], [[4, 1, false]]]);
  // it has to be in hand first, and the name says so
  for (const options of data.oos.values()) for (const o of options) if (o.type === "item") assert.match(o.name, /（所持時）$/);
});
