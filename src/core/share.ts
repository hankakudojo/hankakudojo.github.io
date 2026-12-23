// The share text of a result (README「成績と比べ合い」): a grid that does not give the answers away

import { formatTime } from "./format.ts";

export interface ShareInput {
  title: string; // 反確道場
  game: string; // デイリーノーマル or デイリーエキスパート for 今日のお題, or the name of the mode. No number: the date of the post tells the day
  opponent?: string; // none in ランダム5問クイズ
  defender: string;
  marks: boolean[];
  timeMs?: number; // 今日のお題 only, like the streak
  streak?: number; // consecutive days, shown from 2
  tags: string[]; // without #
  url: string;
}

export function shareText(r: ShareInput): string {
  const score = r.marks.filter(Boolean).length;
  const total = r.marks.length;
  const perfect = score === total;
  const facts = [`${perfect ? "🏆" : "🎯"} ${score}/${total} ${perfect ? "全問正解！" : "正解"}`];
  if (r.timeMs !== undefined) facts.push(`⏱ ${formatTime(r.timeMs)}`);
  if (r.streak !== undefined && r.streak >= 2) facts.push(`🔥 ${r.streak}日連続`);
  return [
    `${r.title}｜${r.game}`,
    r.opponent === undefined ? `${r.defender}使用` : `${r.opponent}対面（${r.defender}使用）`,
    "",
    r.marks.map((ok) => (ok ? "🟩" : "🟥")).join(" "),
    facts.join(" "),
    "",
    r.tags.map((t) => `#${t}`).join(" "),
    r.url,
  ].join("\n");
}

export function postToXUrl(text: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
}
