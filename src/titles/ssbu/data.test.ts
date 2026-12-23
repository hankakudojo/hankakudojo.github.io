import { test } from "node:test";
import assert from "node:assert/strict";
import { puzzleNumber } from "../../core/day.ts";
import { ssbu } from "./config.ts";
import { data } from "./fixture.ts";
import { advantage, FIGHTER_CONDITION, MOVE_CONDITION } from "./rules.ts";

test("every CSV parses with valid values", () => {
  assert.equal(data.fighters.size, 93); // スティーブ counts once per tool material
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

test("every fighter has all three smash attacks", () => {
  for (const id of data.fighters.keys()) {
    for (const smash of ["fsmash", "usmash", "dsmash"]) {
      assert.ok(data.moves.some((m) => m.fighter === id && m.id === smash), `moves.csv: ${id} has no ${smash}`);
    }
  }
});

test("on-shield advantage of moves with a factor, a separate object or a projectile (UFD, with the freshness bonus)", () => {
  const adv = (fighter: string, id: string) => {
    const m = data.moves.find((x) => x.fighter === fighter && x.id === id);
    assert.ok(m, `${fighter} ${id}`);
    return advantage(m);
  };
  assert.equal(adv("corrin", "fsmash"), -21); // x1.6
  assert.equal(adv("kazuya", "dsmash"), -15); // x1.2
  assert.equal(adv("villager", "fsmash"), -3); // the bowling ball
  assert.equal(adv("isabelle", "usmash"), -11); // the stop sign
  assert.equal(adv("mega_man", "fsmash"), -18); // a projectile
  assert.equal(adv("mario", "dashattack"), -17); // x1.875
  assert.equal(adv("pyra", "dashattack"), -18); // x1.5
  assert.equal(adv("peach", "dashattack"), -13); // the second hit
  assert.equal(adv("olimar", "fsmash"), -12); // a projectile whose hitlag the bonus lengthens too
});

test("the stated conditions belong to known fighters and moves", () => {
  for (const id of Object.keys(FIGHTER_CONDITION)) assert.ok(data.fighters.has(id), id);
  for (const key of Object.keys(MOVE_CONDITION)) assert.ok(data.moves.some((m) => `${m.fighter}:${m.id}` === key), key);
});

test("the published days never change", () => {
  const rows = data.schedule.slice(0, 4).map((p) => [p.opponent, ...p.moves].join(" "));
  assert.deepEqual(rows, ["donkey_kong ftilt dashattack dsmash bair dair", "roy ftilt dashattack fsmash bair dair",
    "corrin ftilt dtilt dashattack dsmash bair", "zero_suit_samus ftilt dashattack usmash dsmash bair"]);
});

test("the aerials of a day are ones people land with at the lowest height, as the question assumes", () => {
  const use = (fighter: string, id: string) => data.moves.find((m) => m.fighter === fighter && m.id === id)?.use ?? 0;
  assert.ok(use("corrin", "nair") > use("corrin", "bair")); // the 空後 of #3, which players found odd
  for (const p of data.schedule.slice(4)) { // #1-#4 were out before this rule
    for (const id of p.moves) {
      const m = data.moves.find((x) => x.fighter === p.opponent && x.id === id);
      if (m?.kind === "aerial") assert.ok(m.use >= 2, `#${p.number} ${p.opponent} ${id}`);
    }
  }
});

test("the five moves of a day are spread over kinds, 3 at least and 4 on most days", () => {
  const kindOf = (fighter: string, id: string) => {
    const m = data.moves.find((x) => x.fighter === fighter && x.id === id);
    return m?.kind === "smash" || m?.kind === "aerial" ? m.kind : id.endsWith("tilt") ? "tilt" : id === "dashattack" ? "dash" : "special";
  };
  const kinds = data.schedule.map((p) => new Set(p.moves.map((id) => kindOf(p.opponent, id))).size);
  assert.ok(Math.min(...kinds) >= 3);
  assert.ok(kinds.filter((n) => n >= 4).length >= kinds.length * 0.9);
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

test("the days of スティーブ, a fighter per tool material, never come close together", () => {
  const days = data.schedule.filter((p) => p.opponent.startsWith("steve")).map((p) => p.number);
  days.slice(1).forEach((n, i) => assert.ok(n - (days[i] ?? 0) >= 7, `#${days[i]} and #${n}`));
});

test(`the schedule covers at least ${ssbu.scheduleDaysAhead} days beyond today`, () => {
  const today = Math.max(puzzleNumber(new Date(), ssbu.start), 0);
  const left = data.schedule.length - today;
  assert.ok(left >= ssbu.scheduleDaysAhead, `only ${left} days left in schedule.csv: extend it with scripts/make-schedule.mjs`);
});
