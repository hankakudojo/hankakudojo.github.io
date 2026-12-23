// トップ: 自キャラ, 今日のお題, what can be played any time, 段位 and 記録.
// It has two sides, ノーマル on paper and エキスパート in the dark (app.ts), and the switch turns it over (README「トップの 2 つの面」).
// One thing leads at any time: choosing a 自キャラ on the first visit, then 今日のお題, then the drill or 特訓 once that is done
import { msUntilNextPuzzle, puzzleDate } from "../core/day.ts";
import { formatCountdown } from "../core/format.ts";
import { answeredCount, type Daily, type Quiz } from "../core/game.ts";
import { esc } from "../core/html.ts";
import { currentStreak, isPerfect, scoreOf, type DailyResult } from "../core/records.ts";
import { trainingOpponents } from "../titles/ssbu/question.ts";
import { openDaily, openQuiz, savedDaily } from "./actions.ts";
import { adSlot, fillAd } from "./ads.ts";
import { rankCard } from "./belt.ts";
import { chosenDefender, data, defenderName, expertLeft, expertOpen, fighterName, FORMAT, QUIZ_NAME, ssbu, today, TITLE, topSide, type Screen } from "./context.ts";
import { turnOver } from "./effects.ts";
import { expertNote } from "./expert.ts";
import { go } from "./nav.ts";
import { daysLog, getGame, getLog, resultOf, setSide } from "./state.ts";
import { recordColumns } from "./stats.ts";
import { breakable, facing, header, icon, longestPart, onAct, rowButton, siteFoot } from "./ui.ts";

function dateLabel(n: number): string {
  const d = puzzleDate(n, ssbu.start);
  return `${d.month}月${d.day}日（${d.weekday}）`;
}

const SIDES: readonly Daily[] = ["daily-ox", "daily"];

// ノーマル | エキスパート, each with how today's puzzle went in it, so that neither is forgotten while the other is on show.
// Before it opens, エキスパート shows its lock and what is left
function sideSwitch(side: Daily, n: number, opponent: string): string {
  const state = (mode: Daily) => {
    if (mode === "daily" && !expertOpen()) return `あと ${expertLeft()} 問で開放`;
    if (!opponent) return "";
    const done = resultOf(mode, n, opponent);
    return done ? `今日 ${scoreOf(done)} / ${done.marks.length}` : savedDaily(mode, n) ? "今日 途中" : "今日 未挑戦";
  };
  return `<div class="sides ${side === "daily" ? "right" : "left"}" role="group" aria-label="モードの切り替え">${SIDES.map((mode) => {
    const locked = mode === "daily" && !expertOpen();
    return `<button type="button" data-act="side" data-side="${mode}" aria-pressed="${mode === side}"${locked ? ' aria-disabled="true"' : ""}><b>${locked ? icon.lock : ""}${FORMAT[mode]}</b><span class="num">${state(mode)}</span></button>`;
  }).join("")}</div>`;
}

// The last 7 days in this mode, inside the 今日のお題 card. Nothing until the first result
function week(mode: Daily, n: number): string {
  const all = daysLog();
  if (!Object.keys(all).length) return "";
  const days = Array.from({ length: Math.min(7, n) }, (_, i) => Math.max(1, n - 6) + i);
  const log = getLog(mode);
  const cells = days.map((k) => {
    const d = puzzleDate(k, ssbu.start);
    const r = log[k];
    return `<span class="box num${r ? (isPerfect(r) ? " perfect" : "") : " empty"}" role="img" aria-label="${d.month}月${d.day}日 ${r ? `${scoreOf(r)} 問正解` : "未解答"}">${r ? scoreOf(r) : ""}</span>`;
  });
  const names = days.map((k) => `<span class="day${k === n ? " today" : ""}" aria-hidden="true">${puzzleDate(k, ssbu.start).weekday}</span>`);
  const streak = currentStreak(all, n);
  return `<div class="recent">
    <div class="week" role="group" aria-label="直近 7 日の正答数（${FORMAT[mode]}）" style="--days:${days.length}">${cells.join("")}${names.join("")}</div>
    ${streak ? `<div class="streak"><b class="num">${streak}</b>日連続</div>` : ""}
  </div>`;
}

const PREPARING = "準備中";

interface Hero {
  sub: string;
  name: string; // the opponent, or 準備中
  note: string; // one line under the name
  log?: string; // the last 7 days
  button?: string;
  off?: string; // text of the bar when there is nothing to press
  over?: boolean; // today's is played: the card turns gray
}

// 今日のお題, the main thing on this screen
function heroCard({ sub, name, note, log = "", button = "", off = "", over = false }: Hero): string {
  return `<section class="card hero${over ? " over" : ""}" aria-label="今日のお題">
    <div class="in">
      <div class="head"><span class="tag tag-red">今日のお題</span><span class="num">${sub}</span></div>
      <p class="nm" style="--n:${longestPart(name)}">${name === PREPARING ? PREPARING : facing(name)}</p>
      ${note ? `<p class="moves">${note}</p>` : ""}
    </div>
    ${log}
    ${button || `<div class="go off">${off}</div>`}
  </section>`;
}

// Start it, go on with it, or see its result
function dailyButton(mode: Daily, n: number, opponent: string): string {
  const done = resultOf(mode, n, opponent);
  const saved = done ? null : savedDaily(mode, n);
  const state = done ? `結果 ${scoreOf(done)} / ${done.marks.length}` : saved ? `再開 ${answeredCount(saved)} / ${saved.moves.length}` : chosenDefender() ? "開始" : "自キャラを選んで開始"; // the list of fighters comes first: say so
  return `<button type="button" class="go num${done ? " done" : ""}" data-act="${mode}" aria-label="${esc(`今日のお題 #${n} ${fighterName(opponent)}対面 ${FORMAT[mode]} ${state}`)}">${done ? icon.check : ""}${state}${icon.chevron}</button>`;
}

function dailyCard(mode: Daily, n: number): string {
  if (n < 1) {
    const first = puzzleDate(1, ssbu.start);
    return heroCard({
      sub: `#1 は ${first.month}月${first.day}日（${first.weekday}）`,
      name: PREPARING,
      note: "5 問 ・ 1 日 1 回。○×クイズドリルは今から遊べます",
      off: "公開前",
    });
  }
  const sub = `#${n} ・ ${dateLabel(n)}`;
  const puzzle = data.schedule[n - 1];
  if (!puzzle) return heroCard({ sub, name: PREPARING, note: "", off: "準備中" });
  const { opponent } = puzzle;
  // the moves are left for the questions to reveal
  const over = resultOf(mode, n, opponent) !== undefined;
  return heroCard({
    sub,
    name: fighterName(opponent),
    note: over
      ? `次のお題まで <b class="num" data-countdown>${formatCountdown(msUntilNextPuzzle(new Date()))}</b>`
      : `${mode === "daily" ? "4 つの反撃から選択" : "反撃確定か非確定か"} ・ 1 日 1 回`,
    log: week(mode, n),
    button: dailyButton(mode, n, opponent),
    over,
  });
}

// A game of an earlier day, which can still be finished
function staleNote(mode: Daily, n: number): string {
  const g = getGame(mode);
  if (!g || g.number === n || resultOf(mode, g.number, g.opponent)) return "";
  return `<p class="notice">#${g.number} の${FORMAT[mode]}（${esc(fighterName(g.opponent))}対面、自キャラ ${esc(defenderName(g.defender))}）が途中です（今日の${FORMAT[mode]}を始めると消えます）。<button type="button" data-act="resume-${mode}">続きを解く</button></p>`;
}

function trainingRow(main: boolean): string {
  const pending = getGame("training");
  return rowButton({
    act: "train",
    title: "キャラを選んで特訓",
    detail:
      pending && pending.phase !== "done"
        ? `途中 ${esc(fighterName(pending.opponent))}対面 ${answeredCount(pending)} / ${pending.moves.length}`
        : `${trainingOpponents(data).length} キャラから相手を選択 ・ 何度でも`,
    dark: true,
    main,
  });
}

// With another 自キャラ than the one in progress, it starts over
function quizRow(quiz: Quiz, detail: string, defender: string | null, main = false): string {
  const pending = getGame(quiz);
  const playing = pending !== null && pending.phase !== "done" && pending.defender === defender;
  return rowButton({
    act: quiz,
    title: QUIZ_NAME[quiz],
    detail: playing ? `途中 ${answeredCount(pending)} / ${pending.moves.length}` : detail,
    dark: quiz !== "ox",
    main,
  });
}

export function topScreen(): Screen {
  const n = today();
  const defender = chosenDefender();
  const side = topSide();
  const expert = side === "daily";
  const opponent = n >= 1 ? (data.schedule[n - 1]?.opponent ?? "") : "";
  const done = opponent !== "" && resultOf(side, n, opponent) !== undefined;
  return {
    title: TITLE,
    html: `
    ${header('<div class="labels"><button type="button" class="label-btn" data-act="updates">最近のアプデ</button><button type="button" class="label-btn" data-act="help">遊び方</button></div>')}
    <main class="page top">
      ${
        defender
          ? `<h1 class="sr" tabindex="-1">反確道場 ${esc(ssbu.label)}</h1>
      <section class="me"><span class="small sub">自キャラ</span><b>${breakable(defenderName(defender))}</b><button type="button" class="btn-mini" data-act="char" aria-label="自キャラを変更">変更</button></section>`
          : `<div class="hello"><h1 tabindex="-1">反撃確定を<wbr>見極めろ！</h1><p>相手の技をガードしたあと、<b>どの反撃が確定するか</b>を答えるクイズ。<span>毎日 5 問。</span></p></div>
      ${rowButton({ act: "char", title: "自キャラを選択", detail: "反撃に使うキャラ ・ あとから変更できます", main: true })}`
      }
      ${sideSwitch(side, n, opponent)}
      ${expert ? expertNote() : ""}
      ${dailyCard(side, n)}
      ${staleNote(side, n)}
      ${expert ? trainingRow(done) + quizRow("random", "相手も技もおまかせの 4択 ・ 何度でも", defender) : quizRow("ox", "この反撃、確定する？ ・ 10 問", defender, done)}
      ${rankCard()}
      ${defender ? recordColumns(side, defender) : ""}
    </main>
    ${adSlot()}
    ${siteFoot(`トップ ${FORMAT[side]}`)}`,
    mount(root) {
      fillAd(root);
      onAct(root, {
        side: (el) => {
          const to: Daily = el.dataset["side"] === "daily" ? "daily" : "daily-ox";
          if (to === side) return;
          turnOver(to === "daily", () => {
            setSide(to);
            go({ name: "top" }, { replace: true });
          });
          document.querySelector<HTMLElement>(`[data-side="${to}"]`)?.focus({ preventScroll: true }); // where the press was
        },
        updates: () => go({ name: "updates" }),
        help: () => go({ name: "help" }),
        char: () => go({ name: "char" }),
        daily: () => openDaily("daily", n),
        "daily-ox": () => openDaily("daily-ox", n),
        ox: () => openQuiz("ox"),
        train: () => go({ name: "train" }),
        random: () => openQuiz("random"),
        "resume-daily": () => go({ name: "play", mode: "daily" }),
        "resume-daily-ox": () => go({ name: "play", mode: "daily-ox" }),
      });
    },
  };
}
