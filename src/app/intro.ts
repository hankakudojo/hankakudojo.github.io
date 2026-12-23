// The screen before a game: what the answers assume, and how the modes differ.
// START creates the game after 始め！, so the clock starts with question 1 and not while this is read.
import type { Daily, Quiz } from "../core/game.ts";
import { esc } from "../core/html.ts";
import { OX_COUNT } from "../titles/ssbu/ox.ts";
import { movesOf } from "../titles/ssbu/question.ts";
import { savedDaily, startDaily, startQuiz, startTraining } from "./actions.ts";
import { chosenDefender, data, defenderName, fighterName, FORMAT, QUIZ_NAME, today, TITLE, type Screen } from "./context.ts";
import { begin } from "./effects.ts";
import { back, currentRoute, go } from "./nav.ts";
import { breakable, closeButton, header, longestPart, modeLabel, onAct, pressesOther } from "./ui.ts";

type Note = readonly [title: string, text: string];

// Many skip this screen, so each title says the rule by itself and the text stays one short sentence
const ANSWER_OX: Note = ["反撃確定か非確定かを答える", "相手が動けるようになる前に当たれば反撃確定です。"];
const ANSWER_PICK: Note = ["確定する反撃をすべて選ぶ", "ひとつもなければ「確定なし」です。"];
const PREMISES: readonly Note[] = [
  ["正面・密着でガード", "距離や向きのずれはないものとします。"],
  ["空中攻撃は最低空", "当てた直後に着地するものとします。"],
  ["リーチは考慮なし", "実戦では届かない反撃もあります。"],
];
// What the quizzes ask about. Time, records and sharing are not rules: 遊び方 has them
const RANDOM: Note = ["相手は毎回おまかせ", "5 問とも相手がちがいます。"];
const OX: Note = ["よく使う技だけ", "1F だけ足りない反撃もあります。"];

// One half of the slanted band: the opponent on the dark side, 自キャラ on the light one
const side = (role: string, name: string) => `<p><small>${role}</small><b style="--n:${longestPart(name)}">${breakable(name)}</b></p>`;

// 特訓 against the given opponent, one of the quizzes, or 今日のお題 (in 4択 unless told otherwise)
export function introScreen({ training, quiz, daily: way = "daily" }: { training?: string | undefined; quiz?: Quiz | undefined; daily?: Daily | undefined }): Screen {
  const n = today();
  const defender = chosenDefender();
  const puzzle = data.schedule[n - 1];
  const opponent = quiz ? "" : (training ?? puzzle?.opponent);
  const total = quiz ? (quiz === "ox" ? OX_COUNT : 5) : training === undefined ? puzzle?.moves.length : movesOf(data, training).length;
  if (!defender || opponent === undefined || !total) return { html: "", mount: () => go({ name: "top" }, { replace: true }) };
  const daily = training === undefined && !quiz;
  const ox = daily ? way === "daily-ox" : quiz === "ox";
  const notes = [ox ? ANSWER_OX : ANSWER_PICK, ...PREMISES, ...(quiz ? [quiz === "ox" ? OX : RANDOM] : [])];
  // 自キャラ was changed on the way: start over with it, or go on as before
  const saved = daily ? savedDaily(way, n) : null;
  const before = saved && saved.defender !== defender ? defenderName(saved.defender) : null;
  const mode = daily ? "今日のお題" : quiz ? QUIZ_NAME[quiz] : "特訓";
  const start = () =>
    void begin(daily ? "red" : "ink", () => {
      if (currentRoute().name !== "intro") return; // left while 始め！ was coming in
      if (daily) startDaily(way, n, defender);
      else if (quiz) startQuiz(quiz, defender);
      else startTraining(opponent, defender);
    });
  return {
    title: `${daily ? `${mode} #${n} ${FORMAT[way]}` : mode} ${TITLE}`,
    html: `${header(closeButton)}
    <main class="page intro">
      <section>
        <div class="top-line">${daily ? modeLabel(mode, n, FORMAT[way]) : modeLabel(mode)}<p class="num">全 ${total} 問 ・ ${daily ? "1 日 1 回" : "何度でも"}</p></div>
        <div class="vs">${side("相手の技", quiz ? "おまかせ" : fighterName(opponent))}${side("反撃", defenderName(defender))}</div>
        <h1 tabindex="-1">ルール</h1>
        ${before ? `<p class="notice">${esc(before)}で解いている途中です。${esc(defenderName(defender))}で START を押すと、${esc(before)}の解答とタイムは消えます。<button type="button" data-act="continue">${esc(before)}で続きから</button></p>` : ""}
      </section>
      <dl>${notes.map(([title, text]) => `<div><dt>${title}</dt><dd>${text}</dd></div>`).join("")}</dl>
    </main>
    <div class="dock"><button type="button" class="btn btn-start ${daily ? "btn-red" : "btn-ink"}" data-act="start">START</button></div>`,
    mount: (root) => onAct(root, { back, start, continue: () => go({ name: "play", mode: way }, { replace: true }) }),
    onKey: (e) => {
      if (e.key !== "Enter" || pressesOther(e, "start")) return false;
      start();
      return true;
    },
  };
}
