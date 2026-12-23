// 問題 and 解説 (design boards Question / Explain), for every mode
import { advance, isDaily, isOx, opponentOf, submit, type GameState, type Mode } from "../core/game.ts";
import { comboAt } from "../core/rank.ts";
import { signed } from "../core/format.ts";
import { esc } from "../core/html.ts";
import { explain, type Explanation, type ExplainRow } from "../titles/ssbu/explain.ts";
import type { Verdict } from "../punish/judge.ts";
import { questionWithOptions, type SsbuQuestion } from "../titles/ssbu/question.ts";
import { endQuiz, endTraining, finishGame } from "./actions.ts";
import { data, defenderName, FORMAT, today, TITLE, type Screen } from "./context.ts";
import { FEEDBACK_ON, feedbackUrl, questionRef } from "./feedback.ts";
import { disputeUrl } from "./links.ts";
import { go, refresh } from "./nav.ts";
import { gapLine, paceOf, paceOfAll, paceStyle, playReveal, race, type Pace } from "./race.ts";
import { clearGame, countDrillCorrect, getGame, setGame } from "./state.ts";
import { breakable, foePanel, header, icon, markIcon, movePhrase, onAct, optionName, pressesOther } from "./ui.ts";

const quit = (mode: Mode) => () => (mode === "random" || mode === "ox" ? endQuiz(mode) : endTraining());

// a double tap on the button of one screen lands on the next one: ignore taps right after a screen appears
const SETTLE_MS = 350;

const FINE_MARGIN = 2; // Fine Play!: 反撃確定 seen with this many F to spare, or fewer

// With a pace, the mark of the question just answered waits until it is decided
function gameBar(g: GameState, p?: Pace): string {
  const what = `${g.number === today() ? "今日のお題" : "お題"} #${g.number}`;
  const note = g.phase === "explain" ? "解説中はタイム停止" : `<i>自キャラ </i>${esc(defenderName(g.defender))}`;
  const steps = g.marks
    .map((m, i) => {
      if (m !== null) return `<span class="${m ? "ok" : "ng"}${p && i === g.index ? ` fresh" style="${paceStyle(p)}` : ""}">${markIcon(m)}</span>`;
      return `<span${i === g.index ? ' class="now"' : ""}>${i + 1}</span>`;
    })
    .join("");
  return header(
    // 今日のお題 is played once a day, so it only pauses (the logo); the others can be left for good at any point
    !isDaily(g.mode)
      ? `<p class="ctx"><span>自キャラ</span><b>${esc(defenderName(g.defender))}</b></p><button type="button" class="label-btn" data-act="quit">${g.mode === "training" ? "特訓" : "クイズ"}を終了</button>`
      : `<p class="ctx num"><b>${what}</b><span class="note">${note}</span></p>`,
    `<span class="sr">${g.moves.length} 問中 ${g.index + 1} 問目</span>
    <div class="steps num" aria-hidden="true">${steps}</div>`,
  );
}

function questionScreen(g: GameState, q: SsbuQuestion): Screen {
  const noneKey = String(q.options.length + 1); // README「操作」: 1〜5 to choose, the last being 確定なし
  const options = q.options
    .map(
      (o, i) => `<button type="button" class="opt" aria-pressed="false" data-act="pick" data-id="${esc(o.id)}" data-key="${i + 1}">
        <span>${optionName(o.name)}${o.note ? ` <small>${esc(o.note)}</small>` : ""}</span><span class="box" aria-hidden="true"></span><span class="chk">${icon.check}</span>
      </button>`,
    )
    .join("");
  return {
    title: `${g.index + 1} 問目 ${TITLE}`,
    html: `${gameBar(g)}
    <main class="q-main">
      ${foePanel(q.attacker.name, q.move.name)}
      <p class="q-ask">確定する反撃をすべて選択</p>
      <div class="opts" role="group" aria-label="反撃の候補">
        ${options}
        <button type="button" class="opt opt-none" aria-pressed="false" data-act="none" data-key="${noneKey}">
          <span>確定なし</span><span class="chk">${icon.check}</span>
        </button>
      </div>
    </main>
    <div class="dock">
      <button type="button" class="btn btn-ink" data-act="submit" disabled>決定</button>
      <p class="keys">キー 1〜${noneKey} で選択 ・ Enter で決定</p>
    </div>`,
    mount(root) {
      const picked = new Set<string>();
      let none = false;
      const submitBtn = root.querySelector<HTMLButtonElement>('[data-act="submit"]');
      const sync = () => {
        root.querySelectorAll<HTMLElement>('[data-act="pick"]').forEach((b) => b.setAttribute("aria-pressed", String(picked.has(b.dataset["id"] ?? ""))));
        root.querySelector('[data-act="none"]')?.setAttribute("aria-pressed", String(none));
        if (!submitBtn) return;
        submitBtn.disabled = !none && picked.size === 0;
        submitBtn.textContent = none ? "決定（確定なし）" : picked.size ? `決定（${picked.size} つ選択）` : "決定";
      };
      const toggle = (id: string) => {
        if (picked.has(id)) picked.delete(id);
        else picked.add(id);
        none = false;
        sync();
      };
      const toggleNone = () => {
        none = !none;
        picked.clear();
        sync();
      };
      const decide = () => {
        if (!none && picked.size === 0) return;
        const latest = getGame(g.mode);
        if (!latest || latest.index !== g.index || latest.phase !== "question") return refresh();
        setGame(submit(latest, none ? [] : [...picked], q.answer, Date.now()));
        refresh();
      };
      onAct(root, {
        pick: (el) => toggle(el.dataset["id"] ?? ""),
        none: toggleNone,
        submit: decide,
        quit: quit(g.mode),
      });
      this.onKey = (e) => {
        if (e.key === "Enter") {
          if (pressesOther(e, "submit")) return false;
          decide();
          return true;
        }
        if (e.key === noneKey) {
          toggleNone();
          return true;
        }
        const option = q.options[Number(e.key) - 1];
        if (/^[1-9]$/.test(e.key) && option) {
          toggle(option.id);
          return true;
        }
        return false;
      };
    },
  };
}

// ○×: one counterattack, answered with a single press
function oxScreen(g: GameState, q: SsbuQuestion, asked: Verdict): Screen {
  return {
    title: `${g.index + 1} 問目 ${TITLE}`,
    html: `${gameBar(g)}
    <main class="q-main ox">
      ${foePanel(q.attacker.name, q.move.name, asked.name)}
      <section class="us-panel" aria-label="反撃">
        <p class="q-move">${movePhrase(q.defender.name, asked.name, "で反撃", q.move.name)}</p>
        ${asked.note ? `<p class="small sub">${esc(asked.note)}</p>` : ""}
      </section>
    </main>
    <div class="dock">
      <p class="q-ask">この反撃は確定する？</p>
      <div class="ox-btns">
        <button type="button" class="btn btn-line" data-act="yes">反撃確定</button>
        <button type="button" class="btn btn-line" data-act="no">非確定</button>
      </div>
      <p class="keys">キー 1 で反撃確定 ・ 2 で非確定</p>
    </div>`,
    mount(root) {
      const shownAt = performance.now();
      const answer = (yes: boolean) => {
        if (performance.now() - shownAt < SETTLE_MS) return;
        const latest = getGame(g.mode);
        if (!latest || latest.index !== g.index || latest.phase !== "question") return refresh();
        const answered = submit(latest, yes ? [asked.id] : [], q.answer, Date.now());
        setGame(answered);
        // towards エキスパートモード, except for questions already explained once
        if (g.mode === "ox" && !answered.retry && answered.marks[g.index]) countDrillCorrect();
        refresh();
      };
      onAct(root, { yes: () => answer(true), no: () => answer(false), quit: quit(g.mode) });
      this.onKey = (e) => {
        if (e.key !== "1" && e.key !== "2") return false;
        answer(e.key === "1");
        return true;
      };
    },
  };
}

// 4択: one chart for the counterattacks, a bar per row, and the limit as one line through all of
// them. A grab's limit is later, so its row carries its own piece of the line with a label.
function chart(e: Explanation): string {
  const at = (f: number) => `${(Math.max(0, Math.min(f, e.scale)) / e.scale) * 100}%`;
  const step = e.scale > 40 ? 10 : 5;
  const axis = [];
  for (let k = 0; k <= e.scale - 3; k += step) if (Math.abs(k - e.limit) > e.scale / 16) axis.push(`<span style="left:${at(k)}">${k}</span>`);
  const shared = e.limit >= 1;
  const rows = e.rows
    .map((r) => {
      const own = r.limit !== e.limit && r.limit >= 1;
      const side = r.limit > e.scale * 0.8 ? "right" : "left"; // keep the label off the frame count
      const line = r.limit < 1 ? "" : `<i class="line" style="left:${at(r.limit)}"></i>${own ? `<span class="own ${side}" style="left:${at(r.limit)}">${r.limit}F</span>` : ""}`;
      const slip = r.right ? "" : `<small class="at-reveal">${r.punishes ? "選び漏れ" : "誤選択"}</small>`;
      return `<li class="${r.right ? "" : "miss"}">
        <span class="nm">${optionName(r.name)}${r.note ? `<small>${breakable(r.note, "から")}</small>` : ""}</span>
        <span class="trk" aria-hidden="true"><i class="fill ${r.punishes ? "bg-yes" : "bg-no"}" style="width:${at(r.frames)};--f:${r.frames}"></i><i class="ticks"></i>${line}</span>
        <span class="fv num at-reveal ${r.punishes ? "yes" : "no"}">${r.frames}F<span class="sr">${r.punishes ? "反撃確定" : "非確定"}</span>${slip}</span>
      </li>`;
    })
    .join("");
  return `<div class="chart" style="--scale:${e.scale}">
    <div class="axis num" aria-hidden="true"><div>${axis.join("")}${shared ? `<i class="line" style="left:${at(e.limit)}"></i><b class="at-reveal" style="left:${at(e.limit)}">境目 ${e.limit}F</b>` : ""}</div></div>
    <ul>${rows}</ul>
    <div class="key" aria-hidden="true"><span><i class="bg-yes"></i>反撃確定</span><span><i class="bg-no"></i>非確定</span><span class="unit">1 目盛り = 1F</span></div>
  </div>`;
}

// The numbers behind the limit and the player's slips; the rest opens below
function calc(e: Explanation, ox: boolean): string {
  const line = (label: string, value: string) => `<div class="ln"><span>${label}</span><b class="num">${value}</b></div>`;
  const row = (r: ExplainRow) => line(`<strong>${esc(r.name)}</strong> ${esc(r.detail)}`, `${r.frames}F`);
  // in ○× there is only the one asked about: always in sight
  const open = e.rows.filter((r) => ox || !r.right);
  const others = e.rows.filter((r) => !open.includes(r));
  const notes = [...e.damageNotes, ...(e.advantageNote ? [e.advantageNote] : []), ...(e.footstoolNote ? [e.footstoolNote] : []), ...(e.swingNote ? [e.swingNote] : []), ...e.grabLimits.map((g) => g.note)];
  return `<section class="calc at-reveal" aria-label="計算">
    ${line(`<strong>ガード硬直</strong> ${esc(e.damageLabel)}`, `${e.shieldstun}F`)}
    ${line(`<strong>硬直差</strong> ${esc(e.advantageFormula)}`, `${signed(e.advantage)}F`)}
    ${e.grabLimits.map((g) => line(`<strong>${esc(g.name)}の境目</strong> ガード不可のため +${g.bonus}F`, g.limit < 1 ? "なし" : `${g.limit}F`)).join("")}
    ${open.map(row).join("")}
    <details>
      <summary>計算をすべて表示</summary>
      ${others.map(row).join("")}
      <ul>${notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>
    </details>
  </section>`;
}

function explainScreen(g: GameState, q: SsbuQuestion): Screen {
  const picked = g.picks[g.index] ?? [];
  const e = explain(data, q, picked);
  const missed = e.rows.filter((r) => !r.right && r.punishes).length;
  const extra = e.rows.filter((r) => !r.right && !r.punishes).length;
  const slips = [...(missed ? [`選び漏れ ${missed}`] : []), ...(extra ? [`誤選択 ${extra}`] : [])].join(" ・ ");
  const asked = isOx(g.mode) ? e.rows[0] : undefined;
  const answer = asked ? (asked.punishes ? "反撃確定" : "非確定") : e.answerText;
  const p = asked ? paceOf(asked) : paceOfAll(e);
  const combo = comboAt(g.marks, g.index);
  // what makes this answer worth a word: a counterattack with 2F or less to spare, 1F away from the other answer,
  // or several right in a row
  const fine = asked !== undefined && asked.punishes && asked.margin <= FINE_MARGIN;
  const close = asked !== undefined && (asked.margin === 0 || Math.abs(asked.margin) === 1);
  const praise = e.correct ? [...(fine ? ['<b class="fine">Fine Play!</b>'] : close ? ["1F を見極めた"] : []), ...(combo > 1 ? [`${combo} 連続正解`] : [])] : close ? ["惜しい！"] : [];
  const last = g.index + 1 >= g.moves.length;
  const names = `${q.attacker.name} ${q.move.name} × ${q.defender.name}`;
  const dispute = FEEDBACK_ON
    ? feedbackUrl({
        from: `解説 ${FORMAT[isOx(g.mode) ? "daily-ox" : "daily"]}`,
        question: questionRef(names, { defender: q.defender.id, attacker: q.attacker.id, move: q.move.id, options: q.options.map((o) => o.id) }),
      })
    : disputeUrl(`[異論] ${names}`, `ssbu/${q.defender.id}/${q.attacker.id}/${q.move.id}`);
  return {
    title: `${g.index + 1} 問目の解説 ${TITLE}`,
    html: `${gameBar(g, p)}
    <main class="ex-main" style="${paceStyle(p)}">
      <div class="foe-panel slim"><p><span class="op">${esc(q.attacker.name)}の</span><b>${breakable(q.move.name)}</b></p><p class="adv num at-reveal"><span class="sr">硬直差 </span>${signed(e.advantage)}<small>F</small></p></div>
      ${asked ? race(asked, e, q.attacker.name) : chart(e)}
      <section class="verdict ${e.correct ? "ok" : "ng"}">
        ${markIcon(e.correct)}
        <h1 tabindex="-1">${e.correct ? "正解" : "不正解"}</h1>
        <span class="sr">正解は ${esc(answer)}</span>
        <span class="praise num">${[...praise, ...(asked ? [] : [slips || (q.answer.length ? "" : "確定なし")])].filter(Boolean).map((t) => `<span>${t}</span>`).join("")}</span>
      </section>
      ${asked ? gapLine(asked) : `<h2 class="concl at-reveal">${esc(e.headline).replace(/F (以内に当たる)/, "F\u00a0$1<wbr>")}</h2>`}
      ${calc(e, asked !== undefined)}
      <a class="btn-mini dispute" href="${esc(dispute)}" target="_blank" rel="noopener" data-count="dispute">${icon.flag}この問題に異論あり</a>
    </main>
    <div class="dock"><button type="button" class="btn btn-ink" data-act="next">${last ? "結果へ" : "次の問題"}</button></div>`,
    mount(root) {
      const shownAt = performance.now();
      const { skip } = playReveal(root, p, { ok: e.correct, combo, place: root.querySelector(".verdict svg") });
      const next = () => {
        // a press before it is decided shows the outcome at once; the one after that goes on
        if (performance.now() - shownAt < SETTLE_MS || skip()) return;
        const latest = getGame(g.mode);
        if (!latest || latest.index !== g.index || latest.phase !== "explain") return refresh();
        const moved = advance(latest, Date.now());
        if (moved.phase === "done") return finishGame(moved);
        setGame(moved);
        refresh();
      };
      onAct(root, { next, quit: quit(g.mode) });
      root.querySelector(".ex-main")?.addEventListener("click", () => performance.now() - shownAt >= SETTLE_MS && skip());
      this.onKey = (ev) => {
        if (ev.key !== "Enter" || pressesOther(ev, "next")) return false;
        next();
        return true;
      };
    },
  };
}

export function playScreen(mode: Mode): Screen {
  const g = getGame(mode);
  if (!g) return { html: "", mount: () => go({ name: mode === "training" ? "train" : "top" }, { replace: true }) };
  if (g.phase === "done") return { html: "", mount: () => finishGame(g) };
  const moveId = g.moves[g.index] ?? "";
  let q: SsbuQuestion;
  try {
    q = questionWithOptions(data, opponentOf(g), moveId, g.defender, g.options[g.index] ?? []);
  } catch {
    // the saved game refers to something no longer in the data: drop it, or the top would offer it forever
    clearGame(mode);
    return { html: "", mount: () => go({ name: "top" }, { replace: true }) };
  }
  if (g.phase !== "question") return explainScreen(g, q);
  const [asked] = q.options;
  if (!isOx(g.mode)) return questionScreen(g, q);
  if (asked) return oxScreen(g, q, asked);
  clearGame(mode); // the counterattack asked about is no longer in the data
  return { html: "", mount: () => go({ name: "top" }, { replace: true }) };
}
