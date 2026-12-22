// 記録: the figures of the two modes, on the top and on the result
import { formatTime, percent } from "../core/format.ts";
import { bestStreak, currentStreak, daysPlayed, fastestPerfect, perfectCount } from "../core/records.ts";
import { trainingOpponents } from "../titles/ssbu/question.ts";
import { data, today } from "./context.ts";
import { getLog, trainingCounts } from "./state.ts";

const time = (ms: number | null) => (ms === null ? "—" : formatTime(ms));

// The top: 今日のお題 and 特訓 side by side. The current streak is in the 今日のお題 card already
export function recordColumns(defender: string): string {
  const log = getLog();
  const { tried, perfect, answered, correct } = trainingCounts(defender);
  const of = `<small> / ${trainingOpponents(data).length}</small>`;
  const column = (title: string, rows: [string, string | number][]) =>
    `<div><h3>${title}</h3><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${v}</dd></div>`).join("")}</dl></div>`;
  return `<section class="sect">
    <h2 class="h2">記録</h2>
    <div class="records">
      ${column("今日のお題", [
        ["挑戦日数", daysPlayed(log)],
        ["最長連続", bestStreak(log)],
        ["全問正解", perfectCount(log)],
        ["最速", time(fastestPerfect(log))],
      ])}
      ${column("キャラを選んで特訓", [
        ["挑戦済", `${tried}${of}`],
        ["全問正解", `${perfect}${of}`],
        ["解答数", answered],
        ["正答率", answered ? `${percent(correct, answered)}<small>%</small>` : "—"],
      ])}
    </div>
    <p class="small sub">特訓の記録は自キャラごと</p>
  </section>`;
}

// The result of 今日のお題
export function resultStats(): string {
  const log = getLog();
  const items = [
    [currentStreak(log, today()), "連続日数"],
    [bestStreak(log), "最長連続"],
    [perfectCount(log), "全問正解"],
    [time(fastestPerfect(log)), "最速"],
  ];
  return `<div class="stats">${items.map(([v, l]) => `<div><b class="num">${v}</b><span>${l}</span></div>`).join("")}</div>`;
}
