// The screen before a game: what the answers assume, and how the modes differ.
// START creates the game after 始め！, so the clock starts with question 1 and not while this is read.
import { esc } from "../core/html.ts";
import { movesOf } from "../titles/ssbu/question.ts";
import { startDaily, startRandom, startTraining } from "./actions.ts";
import { chosenDefender, data, fighterName, today, TITLE, type Screen } from "./context.ts";
import { begin } from "./effects.ts";
import { back, currentRoute, go } from "./nav.ts";
import { closeButton, header, modeLabel, onAct, pressesOther } from "./ui.ts";

type Note = readonly [title: string, text: string];

const PREMISES: readonly Note[] = [
  ["正面・密着でガード", "相手の正面に密着して、技をガードした状況です。"],
  ["空中攻撃は最低空", "相手の空中攻撃は、当てた直後に着地するものとします。"],
  ["リーチは考慮なし", "技のフレームは、密着を前提に測っています。実戦では、距離が離れると届かない反撃もあります。"],
];
const DAILY: readonly Note[] = [
  ["タイムを計測", "START を押すと、すぐに 1 問目が始まります。解説を読んでいる間は止まります。"],
  ["結果を投稿", "解き終えたら、成績を X などに投稿できます。答えは伏せたままなので、ご安心ください。"],
];
const TRAINING: readonly Note[] = [
  ["タイムは計測なし", "時間は気にせず、じっくり考えてください。"],
  ["正答率を記録", "相手ごとの正答率が、自キャラ別に残ります。まちがえた技だけの解き直しもできます。"],
];

const RANDOM: readonly Note[] = [
  ["相手は毎回おまかせ", "全キャラの技から、相手のちがう 5 問が出ます。遊ぶたびに問題が替わります。"],
  ["タイムも記録もなし", "成績は残らないので、気軽に挑戦してください。結果の投稿はできます。"],
];

// 特訓 against the given opponent, ランダム5問クイズ, or 今日のお題 without either
export function introScreen({ training, random = false }: { training?: string | undefined; random?: boolean }): Screen {
  const n = today();
  const defender = chosenDefender();
  const puzzle = data.schedule[n - 1];
  const opponent = random ? "" : (training ?? puzzle?.opponent);
  const total = random ? 5 : training === undefined ? puzzle?.moves.length : movesOf(data, training).length;
  if (!defender || opponent === undefined || !total) return { html: "", mount: () => go({ name: "top" }, { replace: true }) };
  const daily = training === undefined && !random;
  const mode = daily ? "今日のお題" : random ? "ランダム5問クイズ" : "特訓";
  const start = () =>
    void begin(daily ? "red" : "ink", () => {
      if (currentRoute().name !== "intro") return; // left while 始め！ was coming in
      if (daily) startDaily(n, defender);
      else if (random) startRandom(defender);
      else startTraining(opponent, defender);
    });
  return {
    title: `${daily ? `${mode} #${n}` : mode} ${TITLE}`,
    html: `${header(closeButton)}
    <main class="page intro">
      <section>
        ${daily ? modeLabel(mode, n) : modeLabel(mode)}
        <h1 tabindex="-1"><span>${random ? "いろいろな相手" : esc(fighterName(opponent))}の技に、</span><span>${esc(fighterName(defender))}で反撃</span></h1>
        <p>全 ${total} 問、${daily ? "挑戦は 1 日 1 回です" : "何度でも挑戦できます"}。確定する反撃を、すべて選んでください。ひとつもなければ「確定なし」が正解です。</p>
      </section>
      <dl>${[...PREMISES, ...(daily ? DAILY : random ? RANDOM : TRAINING)].map(([title, text]) => `<div><dt>${title}</dt><dd>${text}</dd></div>`).join("")}</dl>
    </main>
    <div class="dock"><button type="button" class="btn btn-start ${daily ? "btn-red" : "btn-ink"}" data-act="start">START</button></div>`,
    mount: (root) => onAct(root, { back, start }),
    onKey: (e) => {
      if (e.key !== "Enter" || pressesOther(e, "start")) return false;
      start();
      return true;
    },
  };
}
