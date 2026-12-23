// The explanation after each answer (design board「解説」): the counterattacks on a frame scale,
// and how the shieldstun, the frame advantage and the limit come out of the data.
import { signed } from "../../core/format.ts";
import type { Verdict } from "../../punish/judge.ts";
import type { SsbuData } from "./data.ts";
import type { SsbuQuestion } from "./question.ts";
import { activeFrame, advantage, FIGHTER_CONDITION, FRESH, GRAB_PENALTY, grabEscape, MOVE_CONDITION, SHIELD_DROP, shieldstun, shieldstunUncapped, type OosOption } from "./rules.ts";

const ONE_ON_ONE = 1.2; // damage multiplier of 1-on-1 matches, shown for reference only

export interface ExplainRow extends Verdict {
  detail: string; // 踏み切り 3 + 発生 7
  picked: boolean;
  right: boolean; // the player's choice on this row was right
}

export interface Explanation {
  correct: boolean;
  answerText: string; // 空前・ガード解除弱, or 確定なし
  rows: ExplainRow[];
  scale: number; // frames across the bars
  limit: number; // the limit shared by the rows, i.e. the opponent's disadvantage; below 1 nothing can punish
  headline: string; // 13F 以内に当たる反撃が確定
  shieldstun: number;
  damageLabel: string; // ダメージ 7.0%
  damageNotes: string[]; // the freshness bonus, the 1-on-1 damage, factors, conditions
  advantage: number;
  advantageFormula: string; // 7 −（全体 25 − 発生 5）
  advantageNote: string | null;
  footstoolNote: string | null;
  swingNote: string | null;
  grabLimits: GrabLimit[]; // つかみ and command grabs shown here, whose limit is later
}

export interface GrabLimit {
  id: string;
  name: string;
  bonus: number;
  limit: number;
  note: string; // why the limit is later
}

function detail(opt: OosOption | undefined, jumpsquat: number): string {
  if (!opt) return "";
  const hit = `${{ "": "発生", front: "前に出る", down: "ヒット" }[opt.hit]} ${opt.startup}`;
  switch (opt.type) {
    case "upb":
    case "usmash":
    case "item":
      return hit;
    case "aerial":
    case "cmdgrab":
      return `踏み切り ${jumpsquat} + ${hit}`;
    case "footstool":
      return `踏み切り ${jumpsquat} + 踏み ${opt.startup}`;
    case "grab":
      return `${hit} + つかみの遅れ ${GRAB_PENALTY}`;
    case "drop":
      return `ガード解除 ${SHIELD_DROP} + ${hit}`;
  }
}

const HIT_LABEL = { "": "発生", last: "最後の段", front: "前に当たる" } as const;

// 7.0, 12.48 (never rounded: the shieldstun is computed from the exact value)
const pct = (n: number) => (Number.isInteger(Math.round(n * 1000) / 100) ? n.toFixed(1) : String(Math.round(n * 100) / 100));

export function explain(data: SsbuData, q: SsbuQuestion, picked: readonly string[]): Explanation {
  const { move, attacker, defender } = q;
  const opts = data.oos.get(defender.id) ?? [];
  const rows = q.options.map((v): ExplainRow => {
    const isPicked = picked.includes(v.id);
    return { ...v, detail: detail(opts.find((o) => o.id === v.id), defender.jumpsquat), picked: isPicked, right: isPicked === v.punishes };
  });
  const widest = Math.max(0, ...rows.flatMap((r) => [r.frames, r.limit]));
  const scale = Math.max(24, 5 * Math.ceil((widest + 1) / 5) + 4);

  const ss = shieldstun(move.damage, move.kind, move.mult);
  const conditions = [FIGHTER_CONDITION[attacker.id], MOVE_CONDITION[`${attacker.id}:${move.id}`]].filter((c) => c !== undefined);
  const damageLabel = `${move.hit === "last" ? "最後の段の" : move.hit === "front" ? "前に当たる段の" : ""}ダメージ ${pct(move.damage)}%`;
  const damageNotes = [...conditions, `OP相殺なしは × ${FRESH}`, `1on1 のダメージは ${pct(move.damage * FRESH * ONE_ON_ONE)}%`];
  if (move.kind === "projectile") damageNotes.push("飛び道具は × 0.29");
  if (move.kind === "smash") damageNotes.push("スマッシュ攻撃は × 0.725");
  if (move.kind === "aerial") damageNotes.push("空中攻撃は × 0.33");
  if (move.mult !== 1) damageNotes.push(`この技は × ${move.mult}`);
  if (shieldstunUncapped(move.damage, move.kind, move.mult) > ss) damageNotes.push("上限 60F");

  const adv = advantage(move);
  const limit = -adv;
  const shown = (type: OosOption["type"]) => rows.find((r) => opts.find((o) => o.id === r.id)?.type === type);
  const footstool = shown("footstool");
  const swing = opts.find((o) => o.hit === "down" && rows.some((r) => r.id === o.id));
  const grabLimits: GrabLimit[] = [];
  const grab = shown("grab");
  if (grab) {
    const bonus = grabEscape(attacker) - 1;
    const byDodge = attacker.spotdodge <= attacker.jumpsquat + 1;
    const escape = byDodge
      ? `その場回避（${attacker.spotdodge}F 目から無敵）`
      : `ジャンプ（${attacker.jumpsquat + 1}F 目から空中）`;
    const note = `つかみはガード不可。${attacker.name}が避ける最速の手段は${escape}`;
    grabLimits.push({ id: grab.id, name: grab.name, bonus, limit: limit + bonus, note });
  }
  const cmdGrab = shown("cmdgrab");
  if (cmdGrab) {
    const bonus = attacker.spotdodge - 1;
    const note = `${cmdGrab.name}はつかみ技でガード不可、空中の相手もつかむ。${attacker.name}が避ける手段はその場回避（${attacker.spotdodge}F 目から無敵）`;
    grabLimits.push({ id: cmdGrab.id, name: cmdGrab.name, bonus, limit: limit + bonus, note });
  }

  const punished = rows.some((r) => r.punishes);
  const headline =
    limit < 1 && !punished
      ? `${attacker.name}が${adv === 0 ? "同時に" : "先に"}動けるため、確定する反撃なし`
      : `${limit}F 以内に当たる反撃が確定${punished ? "" : "（該当なし）"}`;

  return {
    correct: rows.every((r) => r.right),
    answerText: q.answer.length ? rows.filter((r) => r.punishes).map((r) => r.name).join("・") : "確定なし",
    rows,
    scale,
    limit,
    headline,
    shieldstun: ss,
    damageLabel,
    damageNotes,
    advantage: adv,
    advantageFormula:
      move.kind === "aerial"
        ? `${ss} − 着地隙 ${move.landingLag}`
        : `${ss}${move.shieldLag ? ` + ヒットストップ ${move.shieldLag}` : ""} −（全体 ${move.total} − ${HIT_LABEL[move.hit]} ${move.startup}）`,
    advantageNote:
      move.kind === "aerial"
        ? "空中攻撃は着地隙で比べる"
        : move.shieldLag
          ? `${move.kind === "projectile" ? "飛び道具" : "本体から離れた判定"}で止まるのはガードした側だけのため、シールドのヒットストップの分だけ不利が小さい`
          : null,
    footstoolNote: footstool ? `${footstool.name}は、踏むまでの F で比べる。着地隙を踏まれた相手は 27〜28F 動けず、続く技まで確定` : null,
    swingNote: swing ? `${defender.name}の${swing.name}は、出始めが相手の頭上を通るため、発生（${swing.first}F）ではなく、判定が下りてくる持続 ${activeFrame(swing)}F 目（${swing.startup}F）で比べる` : null,
    grabLimits,
  };
}
