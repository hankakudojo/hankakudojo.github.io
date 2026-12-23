import { test } from "node:test";
import assert from "node:assert/strict";
import { mulberry32 } from "../../core/random.ts";
import { judge } from "../../punish/judge.ts";
import type { SsbuData } from "./data.ts";
import { data } from "./fixture.ts";
import { dailyQuestions, findMove, questionFor, questionWithOptions, randomMoves, randomQuestions, trainingQuestions } from "./question.ts";
import { advantage, asDefender, candidates, offered, oosFrames, priority } from "./rules.ts";

const defenders = [...data.oos.keys()];

test("every puzzle gives every 自キャラ five valid questions", () => {
  let total = 0, mixed = 0, none = 0;
  for (const puzzle of data.schedule) {
    for (const d of defenders) {
      const qs = dailyQuestions(data, puzzle, d);
      assert.equal(qs.length, 5);
      for (const q of qs) {
        const at = `#${puzzle.number} ${q.move.id} vs ${d}`;
        const all = judge(candidates(q.move, q.attacker, q.defender, offered(data.oos.get(d) ?? [], q.move, q.attacker, q.defender.jumpsquat)));
        assert.equal(q.options.length, Math.min(4, all.length), at);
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
  // README「1 日 5 技の選び方」: most questions mix both sides (73.3% with the current data)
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

// Players may say that even the fastest one is not used (freq 1), but it never leaves the quiz (freq 0)
test("the fastest guard cancel is offered for every fighter", () => {
  for (const [d, options] of data.oos) {
    const jumpsquat = data.fighters.get(d)?.jumpsquat ?? 3;
    const cancels = options.filter((o) => o.type !== "drop" && o.type !== "grab" && o.type !== "footstool");
    const fastest = Math.min(...cancels.map((o) => oosFrames(o, jumpsquat)));
    assert.ok(cancels.some((o) => priority(o) >= 1 && oosFrames(o, jumpsquat) === fastest), d);
  }
});

const optionIds = (opponent: string, move: string, defender: string, key: string) =>
  questionFor(data, findMove(data, opponent, move), defender, key).options.map((o) => o.id);
const keys = Array.from({ length: 60 }, (_, i) => `k${i}`);

test("ネス's 空N is always offered against ゼニガメ's 横強", () => {
  for (const key of keys) assert.ok(optionIds("pt_squirtle", "ftilt", "ness", key).includes("nair"), key);
});

test("a counterattack that misses short opponents is offered only against the others", () => {
  // 格闘Mii's 空前: never against カービィ or ピカチュウ, still there against ガノンドロフ
  const moves = (id: string) => data.moves.filter((m) => m.fighter === id).map((m) => m.id);
  for (const opponent of ["kirby", "pikachu"]) {
    for (const move of moves(opponent)) for (const key of keys) assert.ok(!optionIds(opponent, move, "mii_brawler", key).includes("fair"), `${opponent} ${move}`);
  }
  assert.ok(moves("ganondorf").some((move) => keys.some((key) => optionIds("ganondorf", move, "mii_brawler", key).includes("fair"))));
  // four choices are left for every fighter
  const jab = findMove(data, "kirby", "ftilt");
  for (const [d, options] of data.oos) assert.ok(offered(options, jab, { short: true }, 3).length >= 4, d);
});

test("a footstool is offered only against landing lag, and never where its exact frame decides the answer", () => {
  let shown = 0;
  for (const move of data.moves) {
    for (const [d, options] of data.oos) {
      if (!options.some((o) => o.type === "footstool")) continue;
      const q = questionFor(data, move, d, "k0");
      const footstool = q.options.find((o) => o.id === "footstool");
      if (!footstool) continue;
      shown++;
      assert.equal(move.kind, "aerial", `${move.fighter} ${move.id} vs ${d}`);
      assert.notEqual(q.disadvantage, footstool.frames, `${move.fighter} ${move.id} vs ${d}`);
      assert.equal(footstool.punishes, q.disadvantage > footstool.frames);
    }
  }
  assert.ok(shown > 0);
  // スティーブ, who relies on it most: always offered when it only just punishes
  for (const key of keys) assert.ok(optionIds("roy", "bair", "steve", key).includes("footstool"), key);
});

test("a counterattack that another outclasses is not offered", () => {
  // ネス's 上スマ is 8F faster than ガード解除横強 and hits harder
  for (const opponent of ["donkey_kong", "pt_squirtle"]) {
    for (const m of data.moves.filter((x) => x.fighter === opponent)) for (const key of keys) assert.ok(!optionIds(opponent, m.id, "ness", key).includes("drop_ftilt"), `${opponent} ${m.id}`);
  }
  for (const [d, options] of data.oos) {
    for (const o of options) {
      for (const id of o.better) assert.ok(options.some((b) => b.id === id && b.better.length === 0), `${d} ${o.id}: ${id}`);
      // 最大反撃 and what people use stay, whatever else there is
      if (priority(o) >= 2) assert.deepEqual(o.better, [], `${d} ${o.id}`);
    }
  }
});

test("a counterattack that starts combos stays, though another hits harder", () => {
  const level = (fighter: string, id: string) => {
    const options = data.oos.get(fighter) ?? [];
    return offered(options, findMove(data, "donkey_kong", "fsmash"), { short: false }, 3).find((o) => o.id === id)?.freq;
  };
  assert.equal(level("greninja", "drop_dtilt"), 1);
  assert.equal(level("mario", "drop_dtilt"), 1);
  for (const [d, options] of data.oos) {
    const grab = options.find((o) => o.type === "grab");
    if (grab) assert.equal(level(d, grab.id), grab.freq, d);
  }
});

test("a counterattack comes back against short opponents when the one outclassing it misses them", () => {
  // マリオ's 上スマ misses them, and nothing else as fast hits harder than ガード解除下スマ
  const mario = data.oos.get("mario") ?? [];
  const smash = findMove(data, "donkey_kong", "fsmash");
  const level = (short: boolean) => offered(mario, smash, { short }, 3).find((o) => o.id === "drop_dsmash")?.freq;
  assert.equal(level(true), 1);
  assert.notEqual(level(false), 1);
});

test("a saved game keeps its options, whatever is offered now", () => {
  const q = questionWithOptions(data, "kirby", "ftilt", "mii_brawler", ["nair", "fair", "grab"]);
  assert.deepEqual(q.options.map((o) => o.id), ["nair", "fair", "grab"]);
});

test("最大反撃 is never less preferred than a common counterattack, however rarely it is used", () => {
  const mario = data.oos.get("mario")?.find((o) => o.id === "drop_fsmash");
  assert.deepEqual([mario?.freq, mario?.max, mario && priority(mario)], [1, true, 2]);
  for (const options of data.oos.values()) for (const o of options) if (o.max && o.hit !== "down") assert.ok(priority(o) >= 2);
  // whenever a 最大反撃 横スマ punishes, it is among the choices
  for (const puzzle of data.schedule) {
    for (const d of defenders) {
      const fsmash = data.oos.get(d)?.find((o) => o.id === "drop_fsmash" && o.max);
      if (!fsmash) continue;
      for (const q of dailyQuestions(data, puzzle, d)) {
        if (fsmash.missesShort && q.attacker.short) continue;
        if (oosFrames(fsmash, q.defender.jumpsquat) <= q.disadvantage) assert.ok(q.answer.includes("drop_fsmash"), `#${puzzle.number} ${q.move.id} vs ${d}`);
      }
    }
  }
});

test("a counterattack that waits for the swing to come down is a level less preferred", () => {
  const down = [...data.oos.values()].flat().filter((o) => o.hit === "down");
  const count = (id: string) => down.filter((o) => o.id === id).length;
  assert.deepEqual([count("fair"), count("nair"), down.length], [32, 11, 43]); // 空前: 28 fighters, スティーブ once per tool material
  for (const o of down) assert.equal(priority(o), priority({ ...o, hit: "" }) - 1);
});

test("アイク and ソラ: 空N starts combos, so it comes up on nearly every day the opponent is tall enough", () => {
  for (const d of ["ike", "sora"]) {
    const nair = data.oos.get(d)?.find((o) => o.id === "nair");
    assert.deepEqual([nair?.combo, nair?.hit, nair && priority(nair)], [true, "down", 2], d);
    const days = data.schedule.filter((p) => !data.fighters.get(p.opponent)?.short); // it passes over short opponents
    const shown = days.filter((p) => dailyQuestions(data, p, d).some((q) => q.options.some((o) => o.id === "nair")));
    assert.ok(shown.length >= 0.95 * days.length, `${d}: ${shown.length} of ${days.length} days`);
  }
});

test("ネス: a big opening asks whether ガード解除横B (PKファイヤー) and ガード解除横スマ are each in time", () => {
  const frames = new Map(data.oos.get("ness")?.map((o) => [o.id, oosFrames(o, 3)]));
  assert.deepEqual([frames.get("dair"), frames.get("drop_sb"), frames.get("drop_fsmash")], [21, 29, 32]);
  for (const m of data.moves.filter((x) => -advantage(x) >= 28)) {
    for (const key of keys) {
      const ids = optionIds(m.fighter, m.id, "ness", key);
      for (const id of ["dair", "drop_sb", "drop_fsmash"]) assert.ok(ids.includes(id), `${m.fighter} ${m.id} ${key}: ${id}`);
    }
  }
});

test("スティーブ is a fighter per tool material: gold swings faster, the others only hit harder", () => {
  const frames = (id: string, option: string) => (data.oos.get(id) ?? []).filter((o) => o.id === option).map((o) => oosFrames(o, 3))[0];
  for (const [option, gold, other] of [["nair", 6, 7], ["drop_utilt", 16, 18], ["drop_fsmash", 21, 24], ["usmash", 8, 8]] as const) {
    assert.equal(frames("steve_gold", option), gold, option);
    for (const id of ["steve_wood", "steve_stone", "steve", "steve_diamond"]) assert.equal(frames(id, option), other, `${id} ${option}`);
  }
  // 横スマ on shield; the freshness bonus brings stone level with iron
  const fsmash = ["steve_wood", "steve_stone", "steve", "steve_gold", "steve_diamond"].map((id) => advantage(findMove(data, id, "fsmash")));
  assert.deepEqual(fsmash, [-19, -18, -18, -14, -16]);
});

test("as 自キャラ, スティーブ is one fighter for every tool but gold: the rows that stand for each other are the same", () => {
  const rows = (id: string) => data.oos.get(id) ?? [];
  const merged = [...data.fighters.keys()].filter((id) => asDefender(id) !== id);
  assert.deepEqual(merged, ["steve_wood", "steve_stone", "steve_diamond"]);
  for (const id of merged) assert.deepEqual(rows(id), rows(asDefender(id)), id);
  assert.notDeepEqual(rows("steve_gold"), rows("steve"));
  const q = questionWithOptions(data, "steve", "utilt", "steve_wood", ["nair"]);
  assert.deepEqual([q.attacker.name, q.defender.name, q.options[0]?.name], ["スティーブ（鉄）", "スティーブ", "空剣・空N"]);
});

test("ランダム5問クイズ asks about five opponents, with questions that differ", () => {
  const seen = new Set<string>();
  for (let seed = 0; seed < 300; seed++) {
    const rand = mulberry32(seed);
    const qs = randomQuestions(data, randomMoves(data, rand), "ness", rand);
    assert.equal(qs.length, 5);
    assert.equal(new Set(qs.map((q) => q.attacker.id)).size, 5);
    assert.equal(new Set(qs.map((q) => q.disadvantage)).size, 5);
    assert.ok(qs.filter((q) => q.disadvantage <= 8).length <= 1);
    for (const q of qs) {
      assert.equal(q.options.length, 4);
      seen.add(q.attacker.id);
    }
  }
  assert.equal(seen.size, data.fighters.size);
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
