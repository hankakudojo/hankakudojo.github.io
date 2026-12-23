// 結果, 特訓の結果 and the results of the quizzes
import { msUntilNextPuzzle } from "../core/day.ts";
import { formatCountdown, formatTime, percent, signed } from "../core/format.ts";
import type { Daily, Quiz } from "../core/game.ts";
import { esc } from "../core/html.ts";
import { bestCombo } from "../core/rank.ts";
import { currentStreak, isPerfect, scoreOf } from "../core/records.ts";
import { postToXUrl, shareText } from "../core/share.ts";
import { OX_COUNT } from "../titles/ssbu/ox.ts";
import { findMove, movesOf, questionWithOptions } from "../titles/ssbu/question.ts";
import { advantage } from "../titles/ssbu/rules.ts";
import { openDaily, openQuiz, openTraining, startQuiz, startTraining, takeGain } from "./actions.ts";
import { adSlot, fillAd } from "./ads.ts";
import { growBelt, rankCard } from "./belt.ts";
import { perfectFx } from "./celebrate.ts";
import { chosenDefender, data, expertOpen, fighterName, FORMAT, moveName, QUIZ_NAME, today, TITLE, type Screen } from "./context.ts";
import { expertNote } from "./expert.ts";
import { SITE } from "./links.ts";
import { back, backTo, go } from "./nav.ts";
import { daysLog, lastQuiz, lastTraining, resultOf, trainingRecords, type LastQuiz } from "./state.ts";
import { resultStats } from "./stats.ts";
import { breakable, closeButton, feedbackRow, header, icon, markIcon, modeLabel, onAct, pageTitle, pressesOther, rowButton, siteFoot, splitForm } from "./ui.ts";

// Share sheet on phones, copy on computers (README「成績と比べ合い」)
function canShareSheet(): boolean {
  return typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;
}

// What every share text has in common. The name goes without "SP": the tags say which game it is
const SHARE = { title: "反確道場", tags: ["反確道場", "スマブラSP"] };
// A retry of the missed ones says so, or its 全問正解 would read as the whole set
const RETRY = "（解き直し）";

function shareButtons(text: string, from: string, main = true): string {
  return `<div>
        <div class="two">
          <a class="btn ${main ? "btn-ink" : "btn-line"}" href="${esc(postToXUrl(text))}" target="_blank" rel="noopener" data-count="share-x">X に投稿</a>
          <button type="button" class="btn btn-line" data-act="share" data-count="share-copy">${canShareSheet() ? "共有" : "結果をコピー"}</button>
        </div>
        <p class="copied" data-copied aria-live="polite"></p>
        <p class="share-text num" aria-label="共有される文" hidden>${esc(text)}</p>
        ${feedbackRow(from)}
      </div>`;
}

async function share(root: HTMLElement, text: string): Promise<void> {
  const say = (msg: string) => {
    const note = root.querySelector<HTMLElement>("[data-copied]");
    if (note) note.textContent = msg;
  };
  if (canShareSheet()) {
    try {
      await navigator.share({ text });
      return;
    } catch (err) {
      if ((err as DOMException).name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    say("コピーしました");
  } catch {
    const box = root.querySelector<HTMLElement>(".share-text");
    if (box) {
      box.hidden = false;
      getSelection()?.selectAllChildren(box);
    }
    say("文を選択しました。コピーしてください");
  }
}

// The longest run, when there was one
const runOf = (marks: readonly boolean[]) => {
  const best = bestCombo(marks);
  return best > 1 ? `<span class="best"><b class="num">${best}</b>連続正解</span>` : "";
};

// ○ and × in play order, as in the header of the game, larger
const strip = (marks: readonly boolean[]) =>
  `<ol class="strip">${marks.map((m, i) => `<li class="${m ? "ok" : "ng"}" style="--i:${i}"><span class="sr">${m ? "正解" : "不正解"}</span>${markIcon(m)}</li>`).join("")}</ol>`;

const BELT_DELAY = 750; // after the score has landed
const BANNER_DELAY = 2300; // after 全問正解！ has passed

// Five names side by side: how a move is entered goes below it, without the parentheses
function tileName(name: string): string {
  const [base, form] = splitForm(name);
  return `<span>${esc(base).replace("攻撃", "<wbr>攻撃")}${form ? `<small>${esc(form.slice(1, -1))}</small>` : ""}</span>`;
}

export function resultScreen(n: number, mode: Daily = "daily"): Screen {
  const puzzle = data.schedule[n - 1];
  const result = puzzle && resultOf(mode, n, puzzle.opponent);
  if (!result || !puzzle) return { html: "", mount: () => go({ name: "top" }, { replace: true }) };
  const opponent = fighterName(puzzle.opponent);
  const defenderName = fighterName(result.defender);
  const score = scoreOf(result);
  const text = shareText({
    ...SHARE,
    game: `デイリー${FORMAT[mode]}`,
    opponent,
    defender: defenderName,
    marks: result.marks,
    timeMs: result.timeMs,
    streak: currentStreak(daysLog(), n),
    url: `${SITE}/ssbu/${n}/`,
  });
  // the other way to play the same moves, as long as it is their day
  const other: Daily = mode === "daily" ? "daily-ox" : "daily";
  const next = n === today() && !resultOf(other, n, puzzle.opponent) && (other === "daily-ox" || expertOpen());
  const marks = result.marks
    .map((m, i) => {
      const id = puzzle.moves[i];
      return `<li style="--i:${i}"><span class="mk ${m ? "ok-bg" : "ng-bg"}" role="img" aria-label="${m ? "正解" : "不正解"}">${markIcon(m)}</span>${id ? tileName(moveName(puzzle.opponent, id)) : ""}</li>`;
    })
    .join("");
  return {
    title: `#${n} ${FORMAT[mode]}の結果 ${TITLE}`,
    html: `${header(closeButton)}
    <main class="page result">
      <section class="card res${isPerfect(result) ? " perfect" : ""}">
        ${modeLabel(n === today() ? "今日のお題" : "お題", n, FORMAT[mode])}
        <div><h1 tabindex="-1">${breakable(opponent)}対面</h1><p class="small sub">自キャラ ${esc(defenderName)}</p></div>
        <div class="score"><span class="pts num">${score} / ${result.marks.length}</span><span class="time num">${icon.clock}${formatTime(result.timeMs)}</span></div>
        <ol class="marks">${marks}</ol>
      </section>
      ${shareButtons(text, `お題の結果 ${FORMAT[mode]}`)}
      ${expertNote()}
      ${rankCard()}
      ${next ? rowButton({ act: "other", title: `${FORMAT[other]}に挑戦`, detail: other === "daily" ? "同じ 5 つの技で、確定する反撃をすべて選択" : "同じ 5 つの技で、反撃が確定するかを判定", dark: other === "daily" }) : ""}
      ${expertOpen() ? "" : rowButton({ act: "drill", title: QUIZ_NAME.ox, detail: `いろいろな相手の ${OX_COUNT} 問 ・ 何度でも` })}
      ${expertOpen() ? rowButton({ act: "train", title: `${opponent}対面を特訓`, detail: `全 ${movesOf(data, puzzle.opponent).length} 問 ・ 何度でも`, dark: true }) : ""}
      <section class="sect"><h2 class="h2">記録</h2>${resultStats(mode)}</section>
      <section class="clock">
        <div class="small sub">次のお題まで</div>
        <div class="t num" data-countdown>${formatCountdown(msUntilNextPuzzle(new Date()))}</div>
        <div class="small sub">日本時間 0:00 に更新</div>
      </section>
    </main>
    ${adSlot()}
    ${siteFoot(`お題の結果 ${FORMAT[mode]}`)}`,
    mount(root) {
      fillAd(root);
      onAct(root, {
        back,
        share: () => share(root, text),
        other: () => openDaily(other, n),
        drill: () => openQuiz("ox"),
        train: () => openTraining(puzzle.opponent),
      });
      if (isPerfect(result)) perfectFx();
      void growBelt(root, takeGain(), isPerfect(result) ? BANNER_DELAY : BELT_DELAY);
    },
  };
}

export function trainResultScreen(): Screen {
  const last = lastTraining();
  if (!last) return { html: "", mount: () => go({ name: "train" }, { replace: true }) };
  const opponent = fighterName(last.opponent);
  const correct = last.marks.filter(Boolean).length;
  const total = last.marks.length;
  const record = trainingRecords(last.defender)[last.opponent];
  const text = shareText({ ...SHARE, game: `特訓${last.full ? "" : RETRY}`, opponent, defender: fighterName(last.defender), marks: last.marks, url: `${SITE}/ssbu/` });
  const byMove = new Map(last.moves.map((id, i) => [id, last.marks[i] === true]));
  const moves = movesOf(data, last.opponent).filter((m) => byMove.has(m.id));
  const wrong = last.moves.filter((_, i) => !last.marks[i]);
  const all = movesOf(data, last.opponent).length;
  const rows = moves
    .map((m) => {
      const ok = byMove.get(m.id) === true;
      return `<div class="tr"><span class="nm">${esc(m.name)}</span><span class="adv num">${signed(advantage(m))}F</span>
        <span class="mk ${ok ? "ok-bg" : "ng-bg"}" role="img" aria-label="${ok ? "正解" : "不正解"}">${markIcon(ok)}</span></div>`;
    })
    .join("");
  return {
    title: `特訓の結果 ${TITLE}`,
    html: `${header(closeButton)}
    <main class="page tally-page">
      ${pageTitle("特訓の結果")}
      <section class="sum">
        <div class="small sub">${esc(opponent)}対面 ／ 自キャラ ${esc(fighterName(last.defender))}</div>
        <div class="big"><span class="score-big num">${correct}<small> / ${total}</small></span><b>正答率 ${percent(correct, total)}%</b></div>
        ${strip(last.marks)}
        ${record ? `<div class="small sub">${esc(opponent)}対面の累計　${record.answered} 問中 ${record.correct} 問（${percent(record.correct, record.answered)}%）</div>` : ""}
      </section>
      ${rankCard()}
      ${shareButtons(text, "特訓の結果", false)}
      <section class="table">
        <div class="th"><span>技（技表の順）</span><span>硬直差・正誤</span></div>
        ${rows}
      </section>
      ${wrong.length ? `<button type="button" class="text-link" data-act="pick">相手選択</button>` : ""}
    </main>
    <div class="dock"><div class="two">
      <button type="button" class="btn btn-line" data-act="retry-all">全 ${all} 問を再挑戦</button>
      ${wrong.length ? `<button type="button" class="btn btn-ink" data-act="retry-wrong">不正解 ${wrong.length} 問を再挑戦</button>` : `<button type="button" class="btn btn-ink" data-act="pick">相手選択</button>`}
    </div></div>`,
    mount(root) {
      const defender = chosenDefender() ?? last.defender;
      onAct(root, {
        back,
        share: () => share(root, text),
        // straight on: the explanation was shown before the set just finished
        "retry-wrong": () => startTraining(last.opponent, defender, wrong),
        "retry-all": () => startTraining(last.opponent, defender),
        pick: () => backTo({ name: "train" }),
      });
      const perfect = last.full && !wrong.length;
      if (perfect) perfectFx();
      void growBelt(root, takeGain(), perfect ? BANNER_DELAY : BELT_DELAY);
    },
  };
}

// ランダム5問クイズ and ○×クイズドリル
export function quizResultScreen(quiz: Quiz): Screen {
  const leave: Screen = { html: "", mount: () => go({ name: "top" }, { replace: true }) };
  const last = lastQuiz(quiz);
  if (!last) return leave;
  const ox = quiz === "ox";
  const name = QUIZ_NAME[quiz];
  const full = ox ? OX_COUNT : 5;
  const correct = last.questions.filter((q) => q.ok).length;
  const total = last.questions.length;
  const wrong = last.questions.filter((q) => !q.ok);
  const text = shareText({ ...SHARE, game: `${name}${total < full ? RETRY : ""}`, defender: fighterName(last.defender), marks: last.questions.map((q) => q.ok), url: `${SITE}/ssbu/` });
  let rows: string;
  try {
    rows = last.questions
      .map((q) => {
        const m = findMove(data, q.opponent, q.move);
        const foe = esc(fighterName(q.opponent));
        const cells = ox ? oxCells(last.defender, q, `${foe} ${esc(m.name)}`) : `<span class="nm"><small>${foe}</small>${esc(m.name)}</span><span class="adv num">${signed(advantage(m))}F</span>`;
        return `<div class="tr">${cells}
        <span class="mk ${q.ok ? "ok-bg" : "ng-bg"}" role="img" aria-label="${q.ok ? "正解" : "不正解"}">${markIcon(q.ok)}</span></div>`;
      })
      .join("");
  } catch {
    return leave; // a move that is no longer in the data
  }
  return {
    title: `${name}の結果 ${TITLE}`,
    html: `${header(closeButton)}
    <main class="page tally-page">
      ${pageTitle(`${name}の結果`)}
      <section class="sum">
        <div class="small sub">自キャラ ${esc(fighterName(last.defender))}</div>
        <div class="big"><span class="score-big num">${correct}<small> / ${total}</small></span>${runOf(last.questions.map((q) => q.ok))}</div>
        ${strip(last.questions.map((q) => q.ok))}
      </section>
      ${ox ? expertNote() : ""}
      ${rankCard()}
      ${shareButtons(text, `${name}の結果`, false)}
      <section class="table">
        <div class="th"><span>${ox ? "相手の技と反撃" : "相手と技"}</span><span>${ox ? "差" : "硬直差"}・正誤</span></div>
        ${rows}
      </section>
    </main>
    <div class="dock"><div class="${wrong.length ? "two" : "one"}">
      ${wrong.length ? `<button type="button" class="btn btn-line" data-act="retry-wrong">不正解を再挑戦</button>` : ""}
      <button type="button" class="btn btn-ink" data-act="again">別の ${full} 問に挑戦</button>
    </div></div>`,
    mount(root) {
      const defender = chosenDefender() ?? last.defender;
      const again = () => startQuiz(quiz, defender); // straight on: the explanation was shown before the first set
      const shownAt = performance.now();
      this.onKey = (e) => {
        if (e.key !== "Enter" || pressesOther(e, "again") || performance.now() - shownAt < 700) return false;
        again();
        return true;
      };
      onAct(root, {
        back,
        share: () => share(root, text),
        again,
        // ○×クイズドリル asks about a counterattack of the fighter it was played with
        "retry-wrong": () => startQuiz(quiz, ox ? last.defender : defender, wrong),
      });
      const perfect = total >= full && !wrong.length;
      if (perfect) perfectFx();
      void growBelt(root, takeGain(), perfect ? BANNER_DELAY : BELT_DELAY);
    },
  };
}

// The counterattack asked about, and how much it had to spare or missed by
function oxCells(defender: string, q: LastQuiz["questions"][number], against: string): string {
  const v = questionWithOptions(data, q.opponent, q.move, defender, [q.option ?? ""]).options[0];
  if (!v) throw new Error(`unknown counterattack: ${defender} ${q.option}`);
  return `<span class="nm"><small>${against}</small>${esc(v.name)}</span><span class="adv num">${v.punishes ? (v.margin ? `${v.margin}F 猶予` : "ちょうど") : `${-v.margin}F 不足`}</span>`;
}
