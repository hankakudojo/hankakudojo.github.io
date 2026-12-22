// トップ: 自キャラ, 今日のお題, ○×クイズドリル, エキスパートモード and 段位.
// One thing leads at any time: choosing a 自キャラ on the first visit, then 今日のお題, then the drill once that is done
import { msUntilNextPuzzle, puzzleDate } from "../core/day.ts";
import { formatCountdown } from "../core/format.ts";
import { answeredCount, type Daily, type Quiz } from "../core/game.ts";
import { esc } from "../core/html.ts";
import { currentStreak, isPerfect, scoreOf, type DailyResult } from "../core/records.ts";
import { trainingOpponents } from "../titles/ssbu/question.ts";
import { openDaily, openQuiz, savedDaily } from "./actions.ts";
import { adSlot, fillAd } from "./ads.ts";
import { rankCard } from "./belt.ts";
import { chosenDefender, data, expertLeft, expertOpen, fighterName, FORMAT, QUIZ_NAME, ssbu, today, TITLE, type Screen } from "./context.ts";
import { expertNote } from "./expert.ts";
import { go } from "./nav.ts";
import { daysLog, getGame, getLog, resultOf } from "./state.ts";
import { recordColumns } from "./stats.ts";
import { breakable, facing, header, icon, longestPart, onAct, rowButton, siteFoot } from "./ui.ts";

function dateLabel(n: number): string {
  const d = puzzleDate(n, ssbu.start);
  return `${d.month}月${d.day}日（${d.weekday}）`;
}

// The ways to play 今日のお題 that are open: 4択 belongs to エキスパートモード
const ways = (): readonly Daily[] => (expertOpen() ? ["daily-ox", "daily"] : ["daily-ox"]);

// The last 7 days, inside the 今日のお題 card, a row for each way to play. Nothing until the first result
function week(n: number): string {
  const all = daysLog();
  if (!Object.keys(all).length) return "";
  const days = Array.from({ length: Math.min(7, n) }, (_, i) => Math.max(1, n - 6) + i);
  const cell = (k: number, mode: Daily, r: DailyResult | undefined) => {
    const d = puzzleDate(k, ssbu.start);
    return `<span class="box num${r ? (isPerfect(r) ? " perfect" : "") : " empty"}" role="img" aria-label="${d.month}月${d.day}日 ${FORMAT[mode]} ${r ? `${scoreOf(r)} 問正解` : "未解答"}">${r ? scoreOf(r) : ""}</span>`;
  };
  const rows = ways().map((mode) => {
    const log = getLog(mode);
    return `<span class="way" aria-hidden="true">${mode === "daily" ? "エキス<br>パート" : FORMAT[mode]}</span>${days.map((k) => cell(k, mode, log[k])).join("")}`;
  });
  const names = days.map((k) => `<span class="day${k === n ? " today" : ""}" aria-hidden="true">${puzzleDate(k, ssbu.start).weekday}</span>`);
  const streak = currentStreak(all, n);
  return `<div class="recent">
    <div class="week" role="group" aria-label="直近 7 日の正答数" style="--days:${days.length}">${rows.join("")}<span></span>${names.join("")}</div>
    ${streak ? `<div class="streak"><b class="num">${streak}</b>日連続</div>` : ""}
  </div>`;
}

const PREPARING = "準備中";

interface Hero {
  sub: string;
  name: string; // the opponent, or 準備中
  note: string; // one line under the name
  log?: string; // the last 7 days
  buttons?: string;
  off?: string; // text of the bar when there is nothing to press
  over?: boolean; // everything open today is played: the card turns gray
}

// 今日のお題, the main thing on this screen
function heroCard({ sub, name, note, log = "", buttons = "", off = "", over = false }: Hero): string {
  return `<section class="card hero${over ? " over" : ""}" aria-label="今日のお題">
    <div class="in">
      <div class="head"><span class="tag tag-red">今日のお題</span><span class="num">${sub}</span></div>
      <p class="nm" style="--n:${longestPart(name)}">${name === PREPARING ? PREPARING : facing(name)}</p>
      ${note ? `<p class="moves">${note}</p>` : ""}
    </div>
    ${log}
    ${buttons ? `<div class="gos${expertOpen() ? "" : " lead"}">${buttons}</div>` : `<div class="go off">${off}</div>`}
  </section>`;
}

// ○× or 4択: start it, go on with it, or see its result
function wayButton(mode: Daily, n: number, opponent: string): string {
  const done = resultOf(mode, n, opponent);
  const saved = done ? null : savedDaily(mode, n);
  const state = done ? `結果 ${scoreOf(done)} / ${done.marks.length}` : saved ? `再開 ${answeredCount(saved)} / ${saved.moves.length}` : chosenDefender() ? "開始" : "自キャラを選んで開始"; // the list of fighters comes first: say so
  return `<button type="button" class="go${done ? " done" : mode === "daily" ? " dark" : ""}" data-act="${mode}" aria-label="${esc(`今日のお題 #${n} ${fighterName(opponent)}対面 ${FORMAT[mode]} ${state}`)}">
    <b>${FORMAT[mode]}</b><span class="num">${done ? icon.check : ""}${state}${icon.chevron}</span>
  </button>`;
}

// 4択 before エキスパートモード is open
const lockedWay = () => `<div class="go off"><b>${FORMAT.daily}</b><span class="num">${icon.lock}あと ${expertLeft()} 問</span></div>`;

function dailyCard(n: number): string {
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
  const over = ways().every((mode) => resultOf(mode, n, opponent));
  const note = over
    ? `次のお題まで <b class="num" data-countdown>${formatCountdown(msUntilNextPuzzle(new Date()))}</b>`
    : expertOpen()
      ? "それぞれ 1 日 1 回挑戦できます"
      : "1 日 1 回挑戦できます";
  return heroCard({
    sub,
    name: fighterName(opponent),
    note,
    log: week(n),
    buttons: ways().map((mode) => wayButton(mode, n, opponent)).join("") + (expertOpen() ? "" : lockedWay()),
    over,
  });
}

// A game of an earlier day, which can still be finished
function staleNote(mode: Daily, n: number): string {
  const g = getGame(mode);
  if (!g || g.number === n || resultOf(mode, g.number, g.opponent)) return "";
  return `<p class="notice">#${g.number} の${FORMAT[mode]}（${esc(fighterName(g.opponent))}対面、自キャラ ${esc(fighterName(g.defender))}）が途中です（今日の${FORMAT[mode]}を始めると消えます）。<button type="button" data-act="resume-${mode}">続きを解く</button></p>`;
}

function trainingRow(): string {
  const pending = getGame("training");
  return rowButton({
    act: "train",
    title: "キャラを選んで特訓",
    detail:
      pending && pending.phase !== "done"
        ? `途中 ${esc(fighterName(pending.opponent))}対面 ${answeredCount(pending)} / ${pending.moves.length}`
        : `${trainingOpponents(data).length} キャラから相手を選択 ・ 何度でも`,
    dark: true,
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
  const expert = expertOpen()
    ? `<section class="sect"><h2 class="h2">エキスパートモード</h2>${expertNote()}${trainingRow()}${quizRow("random", "相手も技もおまかせの 4択 ・ 何度でも", defender)}</section>`
    : "";
  const opponent = data.schedule[n - 1]?.opponent ?? "";
  const done = n >= 1 && ways().every((mode) => resultOf(mode, n, opponent));
  return {
    title: TITLE,
    html: `
    ${header('<button type="button" class="label-btn" data-act="help">遊び方</button>')}
    <main class="page top">
      ${
        defender
          ? `<h1 class="sr" tabindex="-1">反確道場 ${esc(ssbu.label)}</h1>
      <section class="me"><span class="small sub">自キャラ</span><b>${breakable(fighterName(defender))}</b><button type="button" class="btn-mini" data-act="char" aria-label="自キャラを変更">変更</button></section>`
          : `<div class="hello"><h1 tabindex="-1">反撃確定を<wbr>見極めろ！</h1><p>相手の技をガードしたあと、<b>どの反撃が確定するか</b>を答えるクイズ。<span>毎日 5 問。</span></p></div>
      ${rowButton({ act: "char", title: "自キャラを選択", detail: "反撃に使うキャラ ・ あとから変更できます", main: true })}`
      }
      ${dailyCard(n)}
      ${ways().map((mode) => staleNote(mode, n)).join("")}
      ${quizRow("ox", "この反撃、確定する？ ・ 10 問", defender, done)}
      ${expert}
      ${rankCard()}
      ${defender && (Object.keys(daysLog()).length || expertOpen()) ? recordColumns(defender) : ""}
    </main>
    ${adSlot()}
    ${siteFoot()}`,
    mount(root) {
      fillAd(root);
      onAct(root, {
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
