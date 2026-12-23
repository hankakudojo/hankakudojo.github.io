// 記録: the figures of 今日のお題 and 特訓, on the top and on the result
import type { Daily } from "../core/game.ts";
import { formatTime, percent } from "../core/format.ts";
import { bestStreak, currentStreak, daysPlayed, fastestPerfect, perfectCount } from "../core/records.ts";
import { trainingOpponents } from "../titles/ssbu/question.ts";
import { data, FORMAT, today } from "./context.ts";
import { daysLog, getLog, trainingCounts } from "./state.ts";

const time = (ms: number | null) => (ms === null ? "—" : formatTime(ms));

type Row = [string, string | number];

const figures = (rows: Row[]) => `<div class="stats">${rows.map(([l, v]) => `<div><b class="num">${v}</b><span>${l}</span></div>`).join("")}</div>`;

// The top: 今日のお題 in the mode on show, and 特訓 below エキスパート. Nothing that is still all zeros
export function recordColumns(mode: Daily, defender: string): string {
  const log = getLog(mode);
  const daily = Object.keys(log).length
    ? `<h2 class="h2">記録<span class="small sub">（今日のお題 ${FORMAT[mode]}）</span></h2>
    ${figures([
      ["挑戦日数", daysPlayed(log)],
      ["最長連続", bestStreak(daysLog())],
      ["全問正解", perfectCount(log)],
      ["最速", time(fastestPerfect(log))],
    ])}`
    : "";
  const training = mode === "daily" && trainingCounts(defender).answered ? trainingFigures(defender) : "";
  return daily || training ? `<section class="sect">${daily}${training}</section>` : "";
}

function trainingFigures(defender: string): string {
  const { tried, perfect, answered, correct } = trainingCounts(defender);
  const of = `<small> / ${trainingOpponents(data).length}</small>`;
  return `<h2 class="h2">特訓の記録<span class="small sub">（自キャラごと）</span></h2>
    ${figures([
      ["挑戦済", `${tried}${of}`],
      ["全問正解", `${perfect}${of}`],
      ["解答数", answered],
      ["正答率", answered ? `${percent(correct, answered)}<small>%</small>` : "—"],
    ])}`;
}

// The result of 今日のお題: the streak of both ways to play, then the figures of this one
export function resultStats(mode: Daily): string {
  const days = daysLog();
  const log = getLog(mode);
  return figures([
    ["連続日数", currentStreak(days, today())],
    ["最長連続", bestStreak(days)],
    ["全問正解", perfectCount(log)],
    ["最速", time(fastestPerfect(log))],
  ]);
}
