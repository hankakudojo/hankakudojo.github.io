// 段位 (README): the belt, which grows with every right answer and changes color, on the top and on the results
import { BELT_NAME, standing } from "../core/rank.ts";
import { sparksAt } from "./celebrate.ts";
import { expertLeft, ssbu } from "./context.ts";
import { calm } from "./effects.ts";
import { totalCorrect } from "./state.ts";

const body = (correct: number): string => {
  const { rank, next, left, progress } = standing(correct);
  return `<div class="rk"><b class="rk-name">${rank.name}</b><span class="small sub">${BELT_NAME[rank.belt]}</span><span class="rk-left num">${next ? `${next.name}まで あと<b>${Math.ceil(left)}</b>問` : `正解 <b>${Math.floor(correct)}</b> 問`}</span></div>
    <div class="belt ${rank.belt}" aria-hidden="true" style="--p:${progress.toFixed(4)};--n:${rank.stripes}"><i class="cloth"><i class="stripes"></i></i></div>`;
};

export function rankCard(): string {
  const left = expertLeft();
  return `<section class="rank" aria-label="段位">
    <div data-rank>${body(totalCorrect())}</div>
    ${left ? `<p class="rk-goal"><span>ノーマルで ${ssbu.expertAt} 問正解すると<wbr>エキスパートモード開放</span><b class="num">あと ${left} 問</b></p>` : ""}
  </section>`;
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

// The right answers of the game just finished are added before the player's eyes
export async function growBelt(root: HTMLElement, gained: number, delay: number): Promise<void> {
  const box = root.querySelector<HTMLElement>("[data-rank]");
  if (!box || gained <= 0 || calm()) return;
  const to = totalCorrect();
  const from = Math.max(0, to - gained);
  box.innerHTML = body(from);
  await sleep(delay);
  while (document.querySelector(".fx.opening")) await sleep(100);
  const start = performance.now();
  const ms = Math.min(1400, 500 + gained * 90);
  let shown = standing(from).rank;
  const step = (now: number) => {
    if (!box.isConnected) return;
    const t = Math.min(1, Math.max(0, now - start) / ms);
    const correct = t === 1 ? to : from + (to - from) * (1 - (1 - t) ** 2);
    const { rank } = standing(correct);
    box.innerHTML = body(correct);
    if (rank !== shown) {
      shown = rank;
      box.classList.remove("up");
      void box.offsetWidth; // start the stamp over
      box.classList.add("up");
      box.dataset["up"] = rank.belt === "black" ? "昇段！" : "昇級！";
      sparksAt(box);
    }
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
