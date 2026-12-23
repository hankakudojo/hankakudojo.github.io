import { test } from "node:test";
import assert from "node:assert/strict";
import { data } from "./fixture.ts";
import { explain } from "./explain.ts";
import { dailyQuestions, movesOf, questionWithOptions, trainingOpponents } from "./question.ts";

test("the design's example: Mario ftilt against Luigi", () => {
  const q = questionWithOptions(data, "mario", "ftilt", "luigi", ["fair", "grab", "drop_jab", "drop_ftilt", "drop_dsmash"]);
  const e = explain(data, q, ["fair", "grab"]);
  assert.equal(e.shieldstun, 7);
  assert.equal(e.damageLabel, "ダメージ 7.0%");
  assert.deepEqual(e.damageNotes, ["OP相殺なしは × 1.05", "1on1 のダメージは 8.82%"]);
  assert.equal(e.advantageFormula, "7 −（全体 25 − 発生 5）");
  assert.equal(e.advantage, -13);
  assert.equal(e.advantageNote, null);
  assert.equal(e.limit, 13);
  assert.equal(e.headline, "13F 以内に当たる反撃が確定");
  assert.deepEqual(e.grabLimits, [
    { id: "grab", name: "つかみ", bonus: 2, limit: 15, note: "つかみはガード不可。マリオが避ける最速の手段はその場回避（3F 目から無敵）" },
  ]);
  const fair = e.rows.find((r) => r.id === "fair");
  assert.equal(fair?.detail, `踏み切り ${data.fighters.get("luigi")?.jumpsquat} + ヒット 9`);
  assert.equal(e.rows.find((r) => r.id === "drop_jab")?.detail.startsWith("ガード解除 11 + 発生"), true);
  assert.equal(e.correct, e.rows.every((r) => r.right));
});

test("a forward aerial that starts above the opponent counts from the frame it comes down, and says so", () => {
  const q = questionWithOptions(data, "bowser", "fsmash", "samus", ["nair", "fair"]);
  const [nair, fair] = q.options;
  // サムス's 空前 comes out on 6F but reaches a grounded opponent only with its last blast
  assert.deepEqual([fair?.frames, fair?.note], [33, "攻撃発生から持続25F目でヒット"]);
  assert.equal(nair?.note, undefined);
  const e = explain(data, q, []);
  assert.equal(e.rows.find((r) => r.id === "fair")?.detail, "踏み切り 3 + ヒット 30");
  assert.equal(e.swingNote, "サムスの空前は、出始めが相手の頭上を通るため、発生（6F）ではなく、判定が下りてくる持続 25F 目（30F）で比べる");
  assert.equal(explain(data, questionWithOptions(data, "bowser", "fsmash", "samus", ["nair"]), []).swingNote, null);
});

test("アイク's 空N swings down from above: it comes out on 10F, but counts from 13F", () => {
  const q = questionWithOptions(data, "mario", "fsmash", "ike", ["nair", "upb"]);
  assert.deepEqual([q.options[0]?.frames, q.options[0]?.note], [16, "攻撃発生から持続4F目でヒット"]);
  const e = explain(data, q, []);
  assert.equal(e.rows.find((r) => r.id === "nair")?.detail, "踏み切り 3 + ヒット 13");
  assert.equal(e.swingNote, "アイクの空Nは、出始めが相手の頭上を通るため、発生（10F）ではなく、判定が下りてくる持続 4F 目（13F）で比べる");
});

test("an aerial is compared by its landing lag", () => {
  const q = questionWithOptions(data, "mario", "fair", "luigi", ["upb"]);
  const e = explain(data, q, []);
  assert.match(e.advantageFormula, /^\d+ − 着地隙 \d+$/);
  assert.equal(e.advantageNote, "空中攻撃は着地隙で比べる");
  assert.ok(e.damageNotes.includes("空中攻撃は × 0.33"));
  assert.deepEqual(e.grabLimits, []);
});

test("every daily question can be explained, with bars that fit the scale", () => {
  for (const puzzle of data.schedule.slice(0, 30)) {
    for (const d of ["mario", "luigi", "bayonetta", "kazuya"]) {
      for (const q of dailyQuestions(data, puzzle, d)) {
        const e = explain(data, q, q.answer);
        assert.ok(e.correct);
        assert.equal(e.answerText, q.answer.length ? e.rows.filter((r) => r.punishes).map((r) => r.name).join("・") : "確定なし");
        for (const r of e.rows) {
          assert.ok(r.frames < e.scale && r.limit < e.scale, `${q.move.id} ${r.id}`);
          assert.notEqual(r.detail, "");
          // the chart draws one shared limit, and its own piece for each grab
          assert.equal(r.limit, e.grabLimits.find((g) => g.id === r.id)?.limit ?? e.limit, `${q.move.id} ${r.id}`);
        }
      }
    }
  }
});

test("a saved option removed from the data drops out", () => {
  const q = questionWithOptions(data, "mario", "ftilt", "luigi", ["upb", "no_such_option"]);
  assert.deepEqual(q.options.map((o) => o.id), ["upb"]);
});

test("特訓 offers every fighter, each with at least 5 moves", () => {
  assert.equal(trainingOpponents(data).length, data.fighters.size);
  for (const f of data.fighters.keys()) assert.ok(movesOf(data, f).length >= 5, f);
});

test("a multi-hit move is computed from its last hit", () => {
  const q = questionWithOptions(data, "link", "usmash", "mario", ["upb"]);
  const e = explain(data, q, []);
  assert.equal(e.damageLabel, "最後の段のダメージ 11.0%");
  assert.deepEqual(e.damageNotes, ["OP相殺なしは × 1.05", "1on1 のダメージは 13.86%", "スマッシュ攻撃は × 0.725"]);
  assert.equal(e.advantageFormula, "8 −（全体 77 − 最後の段 41）");
});

test("a fighter-specific state is stated", () => {
  const e = explain(data, questionWithOptions(data, "lucario", "ftilt", "mario", ["upb"]), []);
  assert.ok(e.damageNotes.includes("波導の補正 1.0 倍"), e.damageNotes.join());
});

test("an exact damage is never rounded", () => {
  const e = explain(data, questionWithOptions(data, "steve", "dashattack", "mario", ["upb"]), []);
  assert.equal(e.damageLabel, "ダメージ 12.48%");
  assert.deepEqual(e.damageNotes, ["OP相殺なしは × 1.05", "1on1 のダメージは 15.72%"]);
  assert.equal(e.shieldstun, 12); // ⌊12.48 × 1.05 × 0.8 + 2⌋
});

test("up air is not an out-of-shield option", () => {
  for (const opts of data.oos.values()) assert.ok(opts.every((o) => o.id !== "uair"));
});

test("Bowser's side B is explained as a command grab", () => {
  const q = questionWithOptions(data, "bayonetta", "dtilt", "bowser", ["sb", "grab", "upb"]);
  const e = explain(data, q, []);
  assert.deepEqual(e.grabLimits.map((g) => g.name), ["つかみ", "ジャンプ横B"]);
  const sb = e.grabLimits.find((g) => g.id === "sb");
  assert.equal(sb?.bonus, 5);
  assert.equal(sb?.note, "ジャンプ横Bはつかみ技でガード不可、空中の相手もつかむ。ベヨネッタが避ける手段はその場回避（6F 目から無敵）");
  assert.equal(e.rows.find((r) => r.id === "sb")?.detail, "踏み切り 3 + 発生 6");
});

test("up Bs that never hit an adjacent grounded opponent are not options", () => {
  for (const f of ["sonic", "ness", "lucas", "lucario", "jigglypuff"]) {
    assert.ok(!(data.oos.get(f) ?? []).some((o) => o.id === "upb"), f);
  }
});

test("a move whose first hits are behind is computed from its first hit in front", () => {
  const e = explain(data, questionWithOptions(data, "ridley", "usmash", "mario", ["upb"]), []);
  assert.equal(e.damageLabel, "前に当たる段のダメージ 17.0%");
  assert.match(e.advantageFormula, / − 前に当たる 16）$/);
  const ness = explain(data, questionWithOptions(data, "mario", "ftilt", "ness", ["drop_dsmash"]), []);
  assert.equal(ness.rows.find((r) => r.id === "drop_dsmash")?.detail, "ガード解除 11 + 前に出る 23");
});

test("a projectile adds the shield's hitlag, which its shooter does not share (UFD: PK Fire −28)", () => {
  const e = explain(data, questionWithOptions(data, "ness", "sb", "mario", ["upb"]), []);
  assert.ok(e.damageNotes.includes("飛び道具は × 0.29"));
  assert.equal(e.advantageFormula, "3 + ヒットストップ 6 −（全体 55 − 発生 18）");
  assert.equal(e.advantage, -28);
  assert.match(e.advantageNote ?? "", /ヒットストップの分だけ不利が小さい$/);
});

test("the defender's common counterattacks are marked, and ones that miss in front are gone", () => {
  const ness = data.oos.get("ness") ?? [];
  assert.deepEqual(ness.filter((o) => o.freq === 3).map((o) => o.id).sort(), ["nair", "usmash"]);
  assert.equal(ness.find((o) => o.id === "grab")?.freq, 2);
  assert.ok(!ness.some((o) => o.id === "drop_utilt"));
  assert.ok(!movesOf(data, "ness").some((m) => m.id === "utilt"));
});

test("the headline says so when nothing punishes", () => {
  for (const puzzle of data.schedule.slice(0, 60)) {
    for (const q of dailyQuestions(data, puzzle, "ganondorf")) {
      const e = explain(data, q, []);
      const expected = q.answer.length ? /^\d+F 以内に当たる反撃が確定$/ : e.limit < 1 ? /動けるため、確定する反撃なし$/ : /^\d+F 以内に当たる反撃が確定（該当なし）$/;
      assert.match(e.headline, expected);
    }
  }
});
