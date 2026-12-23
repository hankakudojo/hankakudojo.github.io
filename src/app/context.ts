// What every screen needs: the data, today's puzzle number, names and the chosen fighter
import { puzzleNumber } from "../core/day.ts";
import type { Daily, Quiz } from "../core/game.ts";
import { ssbu } from "../titles/ssbu/config.ts";
import { data } from "../titles/ssbu/load.ts";
import { asDefender, DEFENDER_NAME } from "../titles/ssbu/rules.ts";
import { getDefender, getSide, oxCorrect } from "./state.ts";

export { data, ssbu };

export const TITLE = `反確道場 ${ssbu.label}`;

export const QUIZ_NAME: Readonly<Record<Quiz, string>> = { random: "ランダム5問クイズ", ox: "○×クイズドリル" };

// The two modes, which are also the two ways to play 今日のお題: ノーマル in ○×, エキスパート in 4択
export const FORMAT: Readonly<Record<Daily, string>> = { "daily-ox": "ノーマル", daily: "エキスパート" };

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

// Right answers in ○× still missing for エキスパートモード. ?expert opens it at once, in the dev server only
export function expertLeft(): number {
  if (import.meta.env.DEV && new URLSearchParams(location.search).has("expert")) return 0;
  return Math.max(0, ssbu.expertAt - oxCorrect());
}

export const expertOpen = (): boolean => expertLeft() === 0;

// The side of the top on show: ノーマル until エキスパートモード opens, which turns it over
export const topSide = (): Daily => (expertOpen() ? (getSide() ?? "daily") : "daily-ox");

export function fighterName(id: string): string {
  return data.fighters.get(id)?.name ?? id;
}

// As 自キャラ, スティーブ is one fighter for all tools but the golden ones
export function defenderName(id: string): string {
  return DEFENDER_NAME[asDefender(id)] ?? fighterName(id);
}

export function moveName(opponent: string, id: string): string {
  return data.moves.find((m) => m.fighter === opponent && m.id === id)?.name ?? id;
}

export function chosenDefender(): string | null {
  return getDefender((id) => data.fighters.has(id) && (data.oos.get(id)?.length ?? 0) > 0);
}
