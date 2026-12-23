// Parse data/ssbu/*.csv into typed data. Shared by the site (texts bundled by Vite)
// and the scripts (texts read from disk), so it never touches the file system itself.

import { parseCsv, type Row } from "../../core/csv.ts";
import type { Fighter, HitPoint, Move, MoveKind, OosHit, OosOption, OptionType } from "./rules.ts";

export interface Puzzle {
  number: number;
  opponent: string;
  moves: string[]; // move ids, in move-list order
}

export interface SsbuData {
  fighters: Map<string, Fighter>;
  moves: Move[];
  oos: Map<string, OosOption[]>; // by defender
  schedule: Puzzle[];
}

export interface SsbuTexts {
  fighters: string;
  moves: string;
  oos: string;
  schedule: string;
}

const MOVE_KINDS: readonly MoveKind[] = ["ground", "smash", "aerial", "special", "projectile"];
const HITS: readonly HitPoint[] = ["", "last", "front"];
const OOS_HITS: readonly OosHit[] = ["", "front", "down"];
const OPTION_TYPES: readonly OptionType[] = ["upb", "usmash", "item", "aerial", "footstool", "grab", "cmdgrab", "drop"];

function where(file: string, row: Row): string {
  return `${file}: ${row["fighter"] ?? row["id"] ?? row["number"]} ${row["id"] ?? ""}`.trim();
}

function num(file: string, row: Row, key: string): number {
  const v = Number(row[key]);
  if (row[key] === "" || !Number.isFinite(v)) throw new Error(`${where(file, row)}: ${key} must be a number`);
  return v;
}

function optNum(file: string, row: Row, key: string): number | null {
  return row[key] === "" || row[key] === undefined ? null : num(file, row, key);
}

function oneOf<T extends string>(file: string, row: Row, key: string, allowed: readonly T[]): T {
  const v = row[key] as T;
  if (!allowed.includes(v)) throw new Error(`${where(file, row)}: ${key} "${row[key]}" is not one of ${allowed.join(", ")}`);
  return v;
}

// "1" or empty
function flag(file: string, row: Row, key: string): boolean {
  return oneOf(file, row, key, ["", "1"]) === "1";
}

export function parseData(texts: SsbuTexts): SsbuData {
  const fighters = new Map<string, Fighter>();
  for (const r of parseCsv(texts.fighters)) {
    fighters.set(r["id"] ?? "", {
      id: r["id"] ?? "",
      name: r["name"] ?? "",
      jumpsquat: num("fighters.csv", r, "jumpsquat"),
      spotdodge: num("fighters.csv", r, "spotdodge"),
      short: flag("fighters.csv", r, "short"),
    });
  }

  const moves = parseCsv(texts.moves).map((r): Move => {
    const kind = oneOf("moves.csv", r, "kind", MOVE_KINDS);
    const move: Move = {
      fighter: r["fighter"] ?? "",
      id: r["id"] ?? "",
      name: r["name"] ?? "",
      kind,
      damage: num("moves.csv", r, "damage"),
      startup: num("moves.csv", r, "startup"),
      hit: oneOf("moves.csv", r, "hit", HITS),
      shieldLag: optNum("moves.csv", r, "shield_lag") ?? 0,
      total: optNum("moves.csv", r, "total"),
      landingLag: optNum("moves.csv", r, "landing_lag"),
      mult: optNum("moves.csv", r, "shieldstun_mult") ?? 1,
      use: Number(oneOf("moves.csv", r, "use", ["0", "1", "2", "3"] as const)) as Move["use"],
    };
    if (kind === "projectile" ? move.shieldLag <= 0 : move.shieldLag !== 0 && kind !== "smash") {
      throw new Error(`${where("moves.csv", r)}: shield_lag is required for projectiles, allowed for smashes, and not for other kinds`);
    }
    if (kind === "aerial" ? move.landingLag === null : move.total === null) {
      throw new Error(`${where("moves.csv", r)}: ${kind === "aerial" ? "landing_lag" : "total"} is required`);
    }
    return move;
  });

  const oos = new Map<string, OosOption[]>();
  for (const r of parseCsv(texts.oos)) {
    const fighter = r["fighter"] ?? "";
    if (!oos.has(fighter)) oos.set(fighter, []);
    const startup = num("oos.csv", r, "startup");
    const hit = oneOf("oos.csv", r, "hit", OOS_HITS);
    const first = optNum("oos.csv", r, "first");
    if (hit === "down" ? first === null || first >= startup : first !== null) {
      throw new Error(`${where("oos.csv", r)}: first must be earlier than startup when hit is down, and empty otherwise`);
    }
    oos.get(fighter)?.push({
      id: r["id"] ?? "",
      name: r["name"] ?? "",
      type: oneOf("oos.csv", r, "type", OPTION_TYPES),
      startup,
      hit,
      first: first ?? startup,
      freq: Number(oneOf("oos.csv", r, "freq", ["0", "1", "2", "3"] as const)) as OosOption["freq"],
      max: flag("oos.csv", r, "max"),
      missesShort: flag("oos.csv", r, "misses_short"),
      combo: flag("oos.csv", r, "combo"),
      better: (r["better"] ?? "").split(" ").filter(Boolean),
    });
  }

  const schedule = parseCsv(texts.schedule).map((r) => ({
    number: num("schedule.csv", r, "number"),
    opponent: r["opponent"] ?? "",
    moves: [1, 2, 3, 4, 5].map((i) => r[`move${i}`] ?? ""),
  }));

  return { fighters, moves, oos, schedule };
}
