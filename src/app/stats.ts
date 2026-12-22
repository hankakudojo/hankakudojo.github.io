// 記録: the figures of 今日のお題 and 特訓, on the top and on the result
import type { Daily } from "../core/game.ts";
import { formatTime, percent } from "../core/format.ts";
import { bestStreak, currentStreak, daysPlayed, fastestPerfect, perfectCount } from "../core/records.ts";
import { trainingOpponents } from "../titles/ssbu/question.ts";
import { data, expertOpen, FORMAT, today } from "./context.ts";
import { daysLog, getLog, trainingCounts } from "./state.ts";

const time = (ms: number | null) => (ms === null ? "—" : formatTime(ms));

type Row = [string, string | number];

const figures = (rows: Row[]) => `<div class="stats">${rows.map(([l, v]) => `<div><b class="num">${v}</b><span>${l}</span></div>`).join("")}</div>`;

// The top: 今日のお題 in ○×; once エキスパートモード is open, 4択 beside it and 特訓 below.
// The current streak is in the 今日のお題 card already
export function recordColumns(defender: string): string {
  const rowsOf = (mode: Daily): Row[] => {
    const log = getLog(mode);
    return [
      ["挑戦日数", daysPlayed(log)],
      ["全問正解", perfectCount(log)],
      ["最速", time(fastestPerfect(log))],
    ];
  };
  if (!expertOpen()) {
    return `<section class="sect">
    <h2 class="h2">記録<span class="small sub">（今日のお題 ○×）</span></h2>
    ${figures([["最長連続", bestStreak(daysLog())], ...rowsOf("daily-ox")])}
  </section>`;
  }
  const daily = (mode: Daily) => {
    const rows = rowsOf(mode);
    return `<div><h3>今日のお題 ${FORMAT[mode]}</h3><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${v}</dd></div>`).join("")}</dl></div>`;
  };
  return `<section class="sect">
    <h2 class="h2">記録</h2>
    <div class="records">
      ${daily("daily-ox")}
      ${daily("daily")}
    </div>
    <p class="small sub">最長連続 <b class="num">${bestStreak(daysLog())}</b> 日（どちらかを解いた日）</p>
    ${trainingFigures(defender)}
  </section>`;
}

function trainingFigures(defender: string): string {
  const { tried, perfect, answered, correct } = trainingCounts(defender);
  const of = `<small> / ${trainingOpponents(data).length}</small>`;
  return `<h3 class="h2">特訓<span class="small sub">（自キャラごと）</span></h3>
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
