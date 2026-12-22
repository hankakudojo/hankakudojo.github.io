// The share text of 今日のお題 (README「成績と比べ合い」): a grid that does not give the answers away

import { formatTime } from "./format.ts";

export interface ShareInput {
  title: string; // 反確道場 SP
  number: number;
  opponent: string;
  defender: string;
  marks: boolean[];
  timeMs: number;
  url: string;
}

export function shareText(r: ShareInput): string {
  const grid = r.marks.map((ok) => (ok ? "🟩" : "🟥")).join("");
  const score = r.marks.filter(Boolean).length;
  return `${r.title} #${r.number} ${r.opponent}対面\n${r.defender} ${grid} ${score}/${r.marks.length} ⏱${formatTime(r.timeMs)}\n${r.url}`;
}

export function postToXUrl(text: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
}
