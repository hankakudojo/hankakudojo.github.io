// 結果 and 特訓の結果
import { msUntilNextPuzzle } from "../core/day.ts";
import { formatCountdown, formatTime, percent, signed } from "../core/format.ts";
import { esc } from "../core/html.ts";
import { currentStreak, isPerfect, scoreOf } from "../core/records.ts";
import { postToXUrl, shareText } from "../core/share.ts";
import { movesOf } from "../titles/ssbu/question.ts";
import { advantage } from "../titles/ssbu/rules.ts";
import { openTraining, startTraining } from "./actions.ts";
import { chosenDefender, data, fighterName, moveName, today, TITLE, type Screen } from "./context.ts";
import { SITE } from "./links.ts";
import { back, backTo, go } from "./nav.ts";
import { getLog, lastTraining, resultOf, trainingRecords } from "./state.ts";
import { resultStats } from "./stats.ts";
import { breakable, closeButton, header, icon, markIcon, modeLabel, onAct, pageTitle, rowButton, siteFoot } from "./ui.ts";

// Share sheet on phones, copy on computers (README「成績と比べ合い」)
function canShareSheet(): boolean {
  return typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;
}

export function resultScreen(n: number): Screen {
  const log = getLog();
  const puzzle = data.schedule[n - 1];
  const result = puzzle && resultOf(n, puzzle.opponent);
  if (!result || !puzzle) return { html: "", mount: () => go({ name: "top" }, { replace: true }) };
  const opponent = fighterName(puzzle.opponent);
  const defenderName = fighterName(result.defender);
  const score = scoreOf(result);
  const text = shareText({
    title: TITLE,
    number: n,
    opponent,
    defender: defenderName,
    marks: result.marks,
    timeMs: result.timeMs,
    streak: currentStreak(log, n),
    tags: ["反確道場", "スマブラSP"],
    url: `${SITE}/ssbu/${n}/`,
  });
  const sheet = canShareSheet();
  const trainCount = movesOf(data, puzzle.opponent).length;
  const marks = result.marks
    .map((m, i) => {
      const id = puzzle.moves[i];
      return `<li style="--i:${i}"><span class="mk ${m ? "ok-bg" : "ng-bg"}" role="img" aria-label="${m ? "正解" : "不正解"}">${markIcon(m)}</span>${id ? esc(moveName(puzzle.opponent, id)) : ""}</li>`;
    })
    .join("");
  return {
    title: `#${n} の結果 ${TITLE}`,
    html: `${header(closeButton)}
    <main class="page result">
      <section class="res${isPerfect(result) ? " perfect" : ""}">
        ${modeLabel(n === today() ? "今日のお題" : "お題", n)}
        <div><h1 tabindex="-1">${breakable(opponent)}対面</h1><p class="small sub">自キャラ ${esc(defenderName)}</p></div>
        <div class="score"><span class="pts num">${score} / ${result.marks.length}</span><span class="time num">${icon.clock}${formatTime(result.timeMs)}</span></div>
        <ol class="marks">${marks}</ol>
      </section>
      <div>
        <div class="two">
          <a class="btn btn-ink" href="${esc(postToXUrl(text))}" target="_blank" rel="noopener">X に投稿</a>
          <button type="button" class="btn btn-line" data-act="share">${sheet ? "共有" : "結果をコピー"}</button>
        </div>
        <p class="copied" data-copied aria-live="polite"></p>
        <p class="share-text num" aria-label="共有される文" hidden>${esc(text)}</p>
      </div>
      ${rowButton({ act: "train", title: `${opponent}対面を特訓`, detail: `全 ${trainCount} 問 ・ 何度でも` })}
      <section class="sect"><h2 class="h2">記録</h2>${resultStats()}</section>
      <section class="clock">
        <div class="small sub">次のお題まで</div>
        <div class="t num" data-countdown>${formatCountdown(msUntilNextPuzzle(new Date()))}</div>
        <div class="small sub">日本時間 0:00 に更新</div>
      </section>
    </main>
    ${siteFoot()}`,
    mount(root) {
      const note = root.querySelector<HTMLElement>("[data-copied]");
      const say = (msg: string) => {
        if (note) note.textContent = msg;
      };
      onAct(root, {
        back,
        share: async () => {
          if (sheet) {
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
        },
        train: () => openTraining(puzzle.opponent),
      });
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
    <main class="page" style="gap:22px">
      ${pageTitle("特訓の結果")}
      <section style="display:flex;flex-direction:column;gap:6px">
        <div class="small sub" style="font-size:13px">${esc(opponent)}対面 ／ 自キャラ ${esc(fighterName(last.defender))}</div>
        <div style="display:flex;align-items:baseline;gap:14px"><span class="score-big num">${correct} / ${total}</span><b style="font-size:14px">正答率 ${percent(correct, total)}%</b></div>
        ${record ? `<div class="small sub">${esc(opponent)}対面の累計　${record.answered} 問中 ${record.correct} 問（${percent(record.correct, record.answered)}%）</div>` : ""}
      </section>
      <section class="table">
        <div class="th"><span>技（技表の順）</span><span>硬直差・正誤</span></div>
        ${rows}
      </section>
      <span class="grow"></span>
      ${wrong.length ? `<button type="button" class="btn btn-ink" data-act="retry-wrong">不正解 ${wrong.length} 問を再挑戦</button>` : ""}
      <div class="two">
        <button type="button" class="btn btn-line btn-sm" data-act="retry-all">全 ${all} 問を再挑戦</button>
        <button type="button" class="btn btn-line btn-sm" data-act="pick">相手選択</button>
      </div>
    </main>`,
    mount(root) {
      const defender = chosenDefender() ?? last.defender;
      onAct(root, {
        back,
        // straight on: the explanation was shown before the set just finished
        "retry-wrong": () => startTraining(last.opponent, defender, wrong),
        "retry-all": () => startTraining(last.opponent, defender),
        pick: () => backTo({ name: "train" }),
      });
    },
  };
}
