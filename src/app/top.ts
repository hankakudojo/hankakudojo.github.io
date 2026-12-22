// トップ: 自キャラ, 今日のお題 and the way to 特訓
import { msUntilNextPuzzle, puzzleDate } from "../core/day.ts";
import { formatCountdown, formatTime } from "../core/format.ts";
import { answeredCount, type Quiz } from "../core/game.ts";
import { esc } from "../core/html.ts";
import { currentStreak, isPerfect, scoreOf } from "../core/records.ts";
import { trainingOpponents } from "../titles/ssbu/question.ts";
import { openDaily, openQuiz } from "./actions.ts";
import { chosenDefender, data, fighterName, QUIZ_NAME, ssbu, today, TITLE, type Screen } from "./context.ts";
import { go } from "./nav.ts";
import { getGame, getLog, resultOf } from "./state.ts";
import { recordColumns } from "./stats.ts";
import { breakable, facing, header, icon, longestPart, markIcon, onAct, rowButton, siteFoot } from "./ui.ts";

function dateLabel(n: number): string {
  const d = puzzleDate(n, ssbu.start);
  return `${d.month}月${d.day}日（${d.weekday}）`;
}

function miniMarks(marks: (boolean | null)[]): string {
  return `<span class="mini-marks" aria-hidden="true">${marks
    .map((m) => (m === null ? "<i></i>" : `<i class="${m ? "ok-bg" : "ng-bg"}">${markIcon(m)}</i>`))
    .join("")}</span>`;
}

// The last 7 days, inside the 今日のお題 card. Nothing until the first result
function week(n: number): string {
  const log = getLog();
  if (!Object.keys(log).length) return "";
  const days = [];
  for (let k = Math.max(1, n - 6); k <= n; k++) {
    const r = log[k];
    const d = puzzleDate(k, ssbu.start);
    const box = r
      ? `<span class="box num${isPerfect(r) ? " perfect" : ""}">${scoreOf(r)}</span>`
      : `<span class="box empty"></span>`;
    days.push(`<span class="day${k === n ? " today" : ""}" role="img" aria-label="${d.month}月${d.day}日 ${r ? `${scoreOf(r)} 問正解` : "未解答"}">${box}${d.weekday}</span>`);
  }
  const streak = currentStreak(log, n);
  return `<div class="recent">
    <div class="week" role="group" aria-label="直近 7 日の正答数">${days.join("")}</div>
    ${streak ? `<div class="streak"><b class="num">${streak}</b>日連続</div>` : ""}
  </div>`;
}

const PREPARING = "準備中";

interface HeroAction {
  act: string;
  text: string;
  light?: boolean;
  aria: string;
}

interface Hero {
  sub: string;
  name: string; // the opponent, or 準備中
  body: string;
  go: HeroAction | HeroAction[] | null; // null: nothing to press yet
  off?: string; // text of the bar when there is nothing to press
}

// 今日のお題, the main thing on this screen. A single button stretches over the whole card (CSS),
// so the card can be pressed anywhere while its records stay readable to screen readers.
function heroCard({ sub, name, body, go, off = "" }: Hero): string {
  const actions = go === null ? [] : Array.isArray(go) ? go : [go];
  const buttons = actions.map((a) => {
    const cls = `go${a.light ? " light" : ""}${[...a.text].length > 8 ? " long" : ""}${actions.length === 1 ? " whole" : ""}`;
    return `<button type="button" class="${cls}" data-act="${a.act}" aria-label="${esc(a.aria)}">${esc(a.text)}${icon.chevron}</button>`;
  });
  return `<section class="card hero${actions.length ? " press" : ""}" aria-label="今日のお題">
    <div class="in">
      <div class="head"><span class="tag tag-red">今日のお題</span><span class="num">${sub}</span></div>
      <p class="nm" style="--n:${longestPart(name)}">${name === PREPARING ? PREPARING : facing(name)}</p>
      ${body}
    </div>
    ${buttons.join("") || `<div class="go off">${off}</div>`}
  </section>`;
}

function dailyCard(n: number, defender: string | null): string {
  if (n < 1) {
    const first = puzzleDate(1, ssbu.start);
    return heroCard({
      sub: `#1 は ${first.month}月${first.day}日（${first.weekday}）`,
      name: PREPARING,
      body: `<p class="moves">5 問 ・ 1 日 1 回。特訓は今から遊べます</p>`,
      go: null,
      off: "公開前",
    });
  }
  const sub = `#${n} ・ ${dateLabel(n)}`;
  const puzzle = data.schedule[n - 1];
  if (!puzzle) return heroCard({ sub, name: PREPARING, body: "", go: null, off: "準備中" });
  const name = fighterName(puzzle.opponent);
  const aria = `今日のお題 #${n} ${name}対面`;
  const done = resultOf(n, puzzle.opponent);
  if (done) {
    return heroCard({
      sub,
      name,
      body: `<p class="state num">${miniMarks(done.marks)}<b>${scoreOf(done)} / ${done.marks.length}</b>${formatTime(done.timeMs)}</p>
        <p class="moves">次のお題まで <b class="num" data-countdown>${formatCountdown(msUntilNextPuzzle(new Date()))}</b></p>${week(n)}`,
      go: { act: "result", text: "結果", light: true, aria: `${aria} 結果を見る` },
    });
  }
  const saved = getGame("daily");
  if (saved && saved.number === n && saved.opponent === puzzle.opponent) {
    const progress = `<p class="state num">${miniMarks(saved.marks)}<b>${answeredCount(saved)} / ${saved.moves.length}</b>解答済み</p>`;
    // 自キャラ was changed on the way: start over with it, or go on as before
    if (defender !== null && defender !== saved.defender) {
      const [now, before] = [fighterName(defender), fighterName(saved.defender)];
      return heroCard({
        sub,
        name,
        body: `${progress}<p class="moves">${esc(now)}で始めると、${esc(before)}の解答とタイムは消えます</p>${week(n)}`,
        go: [
          { act: "daily", text: `${now}で最初から`, aria: `${aria} ${now}で最初から` },
          { act: "continue", text: `${before}で続きから`, light: true, aria: `${aria} ${before}で続きから` },
        ],
      });
    }
    return heroCard({ sub, name, body: `${progress}${week(n)}`, go: { act: "daily", text: "再開", aria: `${aria} 再開` } });
  }
  // the moves are left for the questions to reveal
  return heroCard({
    sub,
    name,
    body: `<p class="moves">1日一回だけチャレンジできます</p>${week(n)}`,
    go: defender
      ? { act: "daily", text: "開始", aria: `${aria} 開始` }
      : { act: "choose-daily", text: "自キャラを選んで開始", aria: `${aria} 自キャラを選んで開始` },
  });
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
  });
}

// With another 自キャラ than the one in progress, it starts over
function quizRow(quiz: Quiz, detail: string, defender: string | null): string {
  const pending = getGame(quiz);
  const playing = pending !== null && pending.phase !== "done" && pending.defender === defender;
  return rowButton({
    act: quiz,
    title: QUIZ_NAME[quiz],
    detail: playing ? `途中 ${answeredCount(pending)} / ${pending.moves.length}` : detail,
  });
}

export function topScreen(): Screen {
  const n = today();
  const defender = chosenDefender();
  const stale = getGame("daily");
  const staleNote =
    stale && stale.number !== n && !resultOf(stale.number, stale.opponent)
      ? `<p class="notice">#${stale.number}（${esc(fighterName(stale.opponent))}対面、自キャラ ${esc(fighterName(stale.defender))}）が途中です（今日のお題を始めると消えます）。<button type="button" data-act="resume-stale">続きを解く</button></p>`
      : "";
  return {
    title: TITLE,
    html: `
    ${header('<button type="button" class="label-btn" data-act="help">遊び方</button>')}
    <main class="page top">
      <h1 class="sr" tabindex="-1">反確道場 ${esc(ssbu.label)}</h1>
      ${
        defender
          ? `<section class="me"><span class="small sub">自キャラ</span><b>${breakable(fighterName(defender))}</b><button type="button" class="btn-mini" data-act="char" aria-label="自キャラを変更">変更</button></section>`
          : `<p class="lead">相手の技をガードしたあと、<b>どの反撃が確定するか</b>を選ぶクイズ。毎日 5 問。</p>`
      }
      ${dailyCard(n, defender)}
      ${staleNote}
      ${quizRow("ox", "この反撃、間に合う？ ・ やさしめの 10 問", defender)}
      ${trainingRow()}
      ${quizRow("random", "相手も技もおまかせ ・ 何度でも", defender)}
      ${defender ? recordColumns(defender) : ""}
    </main>
    ${siteFoot()}`,
    mount(root) {
      onAct(root, {
        help: () => go({ name: "help" }),
        char: () => go({ name: "char" }),
        "choose-daily": () => go({ name: "char", then: { kind: "daily" } }),
        daily: () => openDaily(n, defender ?? getGame("daily")?.defender ?? ""),
        result: () => go({ name: "result", number: n }),
        train: () => go({ name: "train" }),
        ox: () => openQuiz("ox"),
        random: () => openQuiz("random"),
        continue: () => go({ name: "play", mode: "daily" }),
        "resume-stale": () => go({ name: "play", mode: "daily" }),
      });
    },
  };
}
