// What every screen needs: the data, today's puzzle number, names and the chosen fighter
import { puzzleNumber } from "../core/day.ts";
import type { Quiz } from "../core/game.ts";
import { ssbu } from "../titles/ssbu/config.ts";
import { data } from "../titles/ssbu/load.ts";
import { getDefender } from "./state.ts";

export { data, ssbu };

export const TITLE = `反確道場 ${ssbu.label}`;

export const QUIZ_NAME: Readonly<Record<Quiz, string>> = { random: "ランダム5問クイズ", ox: "○×クイズ" };

export interface Screen {
  title?: string;
  html: string;
  mount?: (root: HTMLElement) => void;
  onKey?: (e: KeyboardEvent) => boolean; // true when the key was used
}

// ?n=12 previews any puzzle number, in the dev server only
export function today(now = new Date()): number {
  if (import.meta.env.DEV) {
    const forced = Number(new URLSearchParams(location.search).get("n"));
    if (Number.isInteger(forced) && forced > 0) return forced;
  }
  return puzzleNumber(now, ssbu.start);
}

export function fighterName(id: string): string {
  return data.fighters.get(id)?.name ?? id;
}

export function moveName(opponent: string, id: string): string {
  return data.moves.find((m) => m.fighter === opponent && m.id === id)?.name ?? id;
}

export function chosenDefender(): string | null {
  return getDefender((id) => data.fighters.has(id) && (data.oos.get(id)?.length ?? 0) > 0);
}
