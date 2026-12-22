// The moment of truth, for 解説: the opponent's recovery and the counterattack run side by
// side, and ○ or × falls when it is decided (README「効果」). Everything that would give the answer away
// waits for that moment through --reveal; a press before it jumps there.
import { esc } from "../core/html.ts";
import type { Explanation, ExplainRow } from "../titles/ssbu/explain.ts";
import { answerFx } from "./celebrate.ts";
import { calm } from "./effects.ts";
import { optionName } from "./ui.ts";

const LEAD_MS = 160; // the start is seen before anything moves

export interface Pace {
  fps: number; // frames a second, for the bars
  reveal: number; // ms until it is decided
}

// 30F a second, half the speed of the game, kept within a span that is neither missed nor waited for
function pace(decidedAt: number): Pace {
  const seconds = Math.min(0.9, Math.max(0.45, decidedAt / 30));
  return { fps: Math.max(1, decidedAt) / seconds, reveal: LEAD_MS + seconds * 1000 };
}

// ○×: in time when it lands, too late once the opponent can move
export const paceOf = (r: ExplainRow): Pace => pace(r.punishes ? r.frames : Math.max(0, r.limit));

// 4択: when the last limit has passed, a grab's included
export const paceOfAll = (e: Explanation): Pace => pace(Math.max(0, ...e.rows.map((r) => r.limit)));

export const paceStyle = (p: Pace) => `--fps:${p.fps.toFixed(2)};--lead:${LEAD_MS}ms;--reveal:${Math.round(p.reveal)}ms`;

export function race(r: ExplainRow, e: Explanation, foe: string): string {
  const limit = Math.max(0, r.limit);
  const scale = Math.max(10, 5 * Math.ceil((Math.max(r.frames, limit) + 1) / 5));
  const at = (f: number) => `${(f / scale) * 100}%`;
  const axis = [];
  for (let k = 0; k < scale; k += scale > 40 ? 10 : 5) axis.push(`<span style="left:${at(k)}">${k}</span>`);
  const until = limit === 0 ? "はすぐに動ける" : `が${r.limit === e.limit ? "動ける" : "避けられる"}まで`;
  return `<section class="race" style="--scale:${scale}" aria-label="相手の隙と反撃">
    <p class="ln"><span>${esc(foe)}${until}</span><b class="num at-reveal">${limit}F</b></p>
    <div class="lanes" aria-hidden="true">
      <div class="lane"><i class="fill them" style="width:${at(limit)};--f:${limit}"></i></div>
      <div class="lane"><i class="late" style="left:${at(limit)}"></i><i class="fill us${r.punishes ? " in" : ""}" style="width:${at(r.frames)};--f:${r.frames}"></i><i class="ticks"></i></div>
      <i class="line" style="left:${at(limit)}"></i>
    </div>
    <div class="axis num" aria-hidden="true">${axis.join("")}</div>
    <p class="ln us"><span>${optionName(r.name)}</span><b class="num at-reveal">${r.frames}F</b></p>
  </section>`;
}

// How much it had to spare or missed by, in large type
export function gapLine(r: ExplainRow): string {
  const text = !r.punishes ? `<b class="num">${-r.margin}F</b>足りない` : r.margin ? `<b class="num">${r.margin}F</b>の余裕で確定` : "<b>ちょうど</b>間に合う";
  return `<h2 class="gap at-reveal">${text}</h2>`;
}

// Runs the effects of an answer at the moment it is decided. skip() jumps there, and says whether there was anything left to skip
export function playReveal(root: HTMLElement, p: Pace, fx: { ok: boolean; combo: number; place: Element | null }): { skip: () => boolean } {
  let done = false;
  const reveal = () => {
    if (done) return;
    done = true;
    if (root.isConnected) answerFx(fx.ok, fx.place, fx.combo);
  };
  if (calm()) return { skip: () => false };
  const timer = setTimeout(reveal, p.reveal);
  return {
    skip: () => {
      if (done) return false;
      clearTimeout(timer);
      root.getAnimations({ subtree: true }).forEach((a) => a.finish());
      reveal();
      return true;
    },
  };
}
