// SSBU shield rules. Keep the formulas in sync with data/ssbu/README.md.

import type { Candidate } from "../../punish/judge.ts";

export type MoveKind = "ground" | "smash" | "aerial" | "special" | "projectile";
// Which hit of the move the question assumes (data/ssbu/README.md「moves.csv」)
export type HitPoint = "" | "last" | "front";
// Which hit of a counterattack the frames count to (data/ssbu/README.md「oos.csv」)
export type OosHit = "" | "front" | "down";
export type OptionType = "upb" | "usmash" | "item" | "aerial" | "footstool" | "grab" | "cmdgrab" | "drop";

export interface Fighter {
  id: string;
  name: string;
  jumpsquat: number;
  spotdodge: number; // first intangible frame of spot dodge
  short: boolean; // stands low enough that high attacks miss it (see OosOption.missesShort)
}

export interface Move {
  fighter: string;
  id: string;
  name: string;
  kind: MoveKind;
  damage: number;
  startup: number; // grounded moves: the frame of the hit the question assumes (see hit)
  hit: HitPoint; // "": first active frame; last: last hit of a multi-hit move; front: first hit in front (earlier ones are behind)
  shieldLag: number; // projectiles and smashes that hit with a separate object: the shield's hitlag, which the attacker does not share (0 otherwise)
  total: number | null; // ground moves
  landingLag: number | null; // aerials
  mult: number; // shieldstun multiplier of the move itself (1 unless noted)
  use: 0 | 1 | 2 | 3; // how often it is seen in matches (3 = most)
}

export interface OosOption {
  id: string;
  name: string;
  type: OptionType;
  startup: number; // the frame it first hits an opponent in front
  hit: OosHit; // "": first active frame; front: earlier ones come out behind; down: earlier ones pass over the head, and the swing comes down on this frame
  first: number; // the first active frame: the same as startup, or an earlier one when hit is down
  freq: 0 | 1 | 2 | 3; // how often it is used out of shield: 3 first choice, 2 common, 1 depends on the situation, 0 hardly ever
  max: boolean; // the most damage this fighter gets at that speed (最大反撃)
  missesShort: boolean; // tends to miss short opponents, so it is not offered against them
  combo: boolean; // starts combos, which pays more than its own damage
  better: string[]; // options of the same fighter that are as fast and hit harder: this one is rarely worth using
}

// Fighters whose moves change with a state; the data assumes this state (data/ssbu/README.md「前提」)
export const FIGHTER_CONDITION: Readonly<Record<string, string>> = {
  ice_climbers: "ポポのみ（ナナなし）",
  lucario: "波導の補正 1.0 倍",
  joker: "アルセーヌなし",
  rosalina_and_luma: "チコの攻撃は含まない",
};

// 自キャラ that are one and the same: the material of スティーブ's tools changes only the damage he deals, so all of his
// counterattacks land on the same frames, except with gold (a test compares the rows). As opponents they stay apart
const SAME_DEFENDER: Readonly<Record<string, string>> = { steve_wood: "steve", steve_stone: "steve", steve_diamond: "steve" };
export const asDefender = (id: string): string => SAME_DEFENDER[id] ?? id;
// Their names as 自キャラ, where the ones of fighters.csv say too much
export const DEFENDER_NAME: Readonly<Record<string, string>> = { steve: "スティーブ" };

// Conditions of single moves, keyed "fighter:move" (data/ssbu/README.md「前提」)
export const MOVE_CONDITION: Readonly<Record<string, string>> = {
  "olimar:fsmash": "赤ピクミン",
  "olimar:usmash": "赤ピクミン",
  "olimar:dsmash": "赤ピクミン",
  "minmin:fsmash": "アームはラムラム",
  "snake:usmash": "砲弾は含まない",
  "robin:fsmash": "サンダーソード",
  "robin:dsmash": "サンダーソード",
  "hero:fsmash": "会心の一撃なし",
  "hero:usmash": "会心の一撃なし",
  "hero:dsmash": "会心の一撃なし",
  "inkling:usmash": "インクあり",
  "ness:sb": "密着で当てた場合（遠いほど不利は小さい）",
};

const TYPE_MULT: Record<MoveKind, number> = { ground: 1, smash: 0.725, aerial: 0.33, special: 1, projectile: 0.29 };
// A move that has not hit anything lately deals 1.05x its base damage, and the shield feels it too. In a match the base
// damage itself never occurs (a move is either fresh or staled), and a fresh move is the hardest to punish.
export const FRESH = 1.05;
const SHIELDSTUN_CAP = 60;
export const SHIELD_DROP = 11;
const ENOUGH = 6; // options to choose the four from
export const GRAB_PENALTY = 4; // grabbing after the shield was hit

// From the base damage, before the 60F cap. The epsilon guards against float error when the product is an exact integer
export function shieldstunUncapped(damage: number, kind: MoveKind, mult = 1): number {
  return Math.floor(0.8 * damage * FRESH * TYPE_MULT[kind] * mult + 2 + 1e-9);
}

export function shieldstun(damage: number, kind: MoveKind, mult = 1): number {
  return Math.min(SHIELDSTUN_CAP, shieldstunUncapped(damage, kind, mult));
}

type AdvantageInput = Pick<Move, "damage" | "kind" | "startup" | "total" | "landingLag"> & { mult?: number; shieldLag?: number };

// On-shield advantage from the attacker's side (negative = attacker is minus)
export function advantage(move: AdvantageInput): number {
  const ss = shieldstun(move.damage, move.kind, move.mult);
  if (move.kind === "aerial") return ss - (move.landingLag ?? NaN);
  // a projectile or a separate object does not freeze the attacker, so the defender also loses the shield's hitlag
  return ss + (move.shieldLag ?? 0) - ((move.total ?? NaN) - move.startup);
}

// Frames until an out-of-shield option hits, counted from when the defender can act
export function oosFrames(opt: Pick<OosOption, "type" | "startup">, jumpsquat: number): number {
  switch (opt.type) {
    case "upb":
    case "usmash":
    case "item":
      // a held item is thrown straight out of shield, with no jump or shield drop
      return opt.startup;
    case "aerial":
    case "cmdgrab":
      // an aerial or a special done from a jump starts on the first airborne frame (matches UFD's OoS figures)
      return jumpsquat + opt.startup;
    case "footstool":
      // up to the footstool itself: the opponent is then stuck for 27-28F, long enough for the follow-up
      return jumpsquat + opt.startup;
    case "grab":
      return opt.startup + GRAB_PENALTY;
    case "drop":
      return SHIELD_DROP + opt.startup;
  }
}

// First frame (of the attacker's own action) at which it can no longer be grabbed:
// a grab cannot be shielded, so the escapes are spot dodge intangibility or being airborne after jumpsquat
export function grabEscape(fighter: Pick<Fighter, "jumpsquat" | "spotdodge">): number {
  return Math.min(fighter.spotdodge, fighter.jumpsquat + 1);
}

// Latest frame an option may hit and still be guaranteed, given the attacker's disadvantage D.
// The attacker can shield on its first actionable frame (D + 1), which stops everything but a grab.
export function punishLimit(
  opt: Pick<OosOption, "type">,
  disadvantage: number,
  attacker: Pick<Fighter, "jumpsquat" | "spotdodge">,
): number {
  switch (opt.type) {
    case "grab":
      return disadvantage + grabEscape(attacker) - 1;
    case "cmdgrab":
      // it also catches airborne opponents, so only intangibility escapes: spot dodge
      // (rolls never turn intangible earlier than spot dodge)
      return disadvantage + attacker.spotdodge - 1;
    default:
      return disadvantage;
  }
}

// How much an option is preferred when picking the choices (README「選択肢（4 択）」).
// A 最大反撃 is worth knowing however rarely it is used, so it never falls below a common one.
// One that has to wait for the swing to come down is a level lower than it would be: it is slow and easy to misjudge
export function priority(opt: Pick<OosOption, "freq" | "max" | "hit">): number {
  return (opt.max ? Math.max(opt.freq, 2) : opt.freq) - (opt.hit === "down" ? 1 : 0);
}

// The options a question may offer against this move
export function offered(options: readonly OosOption[], move: AdvantageInput, attacker: Pick<Fighter, "short">, jumpsquat: number): OosOption[] {
  const able = options.filter((o) => {
    if (attacker.short && o.missesShort) return false;
    // A footstool stuns an opponent in landing lag, but not one still in the motion of a ground move.
    // Sources put the fastest one at the first or the second airborne frame, so it is left out where that frame decides the answer
    if (o.type === "footstool") return move.kind === "aerial" && -advantage(move) !== oosFrames(o, jumpsquat);
    return true;
  });
  // Nobody uses an option when another is as fast and hits harder, unless it starts combos. The quickest of these come back,
  // as the least preferred, for fighters with too few others to make different questions
  const outclassed = able.filter((o) => !o.combo && o.better.some((id) => able.some((b) => b.id === id)));
  const back = [...outclassed]
    .sort((a, b) => priority(b) - priority(a) || oosFrames(a, jumpsquat) - oosFrames(b, jumpsquat))
    .slice(0, Math.max(0, ENOUGH - (able.length - outclassed.length)));
  return able.flatMap((o) => (!outclassed.includes(o) ? [o] : back.includes(o) ? [{ ...o, freq: 0 as const }] : []));
}

// Which active frame of the move hits: the first active frame counts as 持続 1F 目
export const activeFrame = (opt: Pick<OosOption, "startup" | "first">): number => opt.startup - opt.first + 1;

// Every counterattack of the defender against one move, ready for judge()
export function candidates(move: Move, attacker: Fighter, defender: Fighter, options: readonly OosOption[]): Candidate[] {
  const disadvantage = -advantage(move);
  return options.map((o) => ({
    id: o.id,
    name: o.name,
    ...(o.hit === "down" && { note: `攻撃発生から持続${activeFrame(o)}F目でヒット` }),
    priority: priority(o),
    frames: oosFrames(o, defender.jumpsquat),
    limit: punishLimit(o, disadvantage, attacker),
  }));
}
