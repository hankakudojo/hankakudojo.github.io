// The big moments: ○ or × over the whole screen, louder with every right answer in a row, 全問正解, and the opening of エキスパートモード.
// They lie on top without taking presses, and the next screen clears them, so nothing has to be waited
// for. Only the opening covers the screen, once, and any press ends it. None runs when the OS asks for
// less motion: the screens below say the same things.
import { calm } from "./effects.ts";

const GOLD = ["#f3dfae", "#e3cd9e", "#c79b52", "#fbfaf7"];
const OK = ["#3f9468", "#63c08f", "#e3cd9e", "#fbfaf7"];
const NG = ["#d2493c", "#b8352a", "#7c2219", "#a0947f"];
const PARTY = ["#d2493c", "#3f9468", "#e3cd9e", "#c79b52", "#fbfaf7"];

const between = (a: number, b: number) => a + Math.random() * (b - a);

export function clearFx(): void {
  document.querySelectorAll(".fx").forEach((el) => el.remove());
}

function layer(kind: string, html: string, life: number): HTMLElement {
  clearFx();
  const el = document.createElement("div");
  el.className = `fx ${kind}`;
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = html;
  document.body.append(el);
  setTimeout(() => el.remove(), life);
  return el;
}

interface Burst {
  x?: number; // in % of the screen
  y?: number;
  count: number;
  reach: number; // px
  fall?: number;
  delay?: number;
  ms?: number;
}

// Shards thrown out from a point, then falling
function burst(into: HTMLElement, colors: readonly string[], { x = 50, y = 50, count, reach, fall = 120, delay = 0, ms = 900 }: Burst): void {
  for (let i = 0; i < count; i++) {
    const shard = document.createElement("i");
    shard.className = "shard";
    const long = between(10, 26);
    shard.style.cssText = `left:${x}%;top:${y}%;width:${between(5, 11)}px;height:${long}px;background:${colors[i % colors.length]}`;
    into.append(shard);
    const angle = ((i + Math.random()) / count) * Math.PI * 2;
    const far = reach * between(0.45, 1);
    const [dx, dy, turn] = [Math.cos(angle) * far, Math.sin(angle) * far, between(-540, 540)];
    shard.animate(
      [
        { transform: "translate(-50%, -50%) scale(0.4)", opacity: 1, easing: "cubic-bezier(0.1, 0.8, 0.3, 1)" },
        { transform: `translate(${dx}px, ${dy}px) rotate(${turn * 0.6}deg)`, opacity: 1, offset: 0.45, easing: "ease-in" },
        { transform: `translate(${dx * 1.15}px, ${dy + fall}px) rotate(${turn}deg) scale(0.7)`, opacity: 0 },
      ],
      { duration: ms * between(0.8, 1.1), delay, fill: "forwards" },
    );
  }
}

// Paper falling over the whole screen
function confetti(into: HTMLElement, colors: readonly string[], count: number, delay: number): void {
  for (let i = 0; i < count; i++) {
    const bit = document.createElement("i");
    bit.className = "shard";
    bit.style.cssText = `left:${between(0, 100)}%;top:-24px;width:${between(6, 11)}px;height:${between(9, 17)}px;background:${colors[i % colors.length]}`;
    into.append(bit);
    const sway = between(-70, 70);
    bit.animate(
      [
        { transform: "translate(0, 0)", opacity: 1 },
        { transform: `translate(${sway}px, 55vh) rotate3d(1, 0.6, 0.3, ${between(300, 700)}deg)`, opacity: 1, offset: 0.6 },
        { transform: `translate(${-sway * 0.4}px, 108vh) rotate3d(1, 0.6, 0.3, ${between(800, 1300)}deg)`, opacity: 0.6 },
      ],
      { duration: between(1300, 2100), delay: delay + between(0, 700), fill: "forwards", easing: "cubic-bezier(0.3, 0.2, 0.7, 0.9)" },
    );
  }
}

function shake(power: number, delay: number): void {
  const step = (x: number, y: number) => ({ translate: `${x * power}px ${y * power}px` });
  document.querySelector(".screen")?.animate([step(0, 0), step(-1, 0.5), step(0.9, -0.6), step(-0.6, 0.3), step(0.3, -0.2), step(0, 0)], { duration: 300, delay });
}

const RIGHT = '<circle cx="12" cy="12" r="8" pathLength="1"/>';
const WRONG = '<path d="M5 5l14 14" pathLength="1"/><path d="M19 5L5 19" pathLength="1"/>';

// ○ or × is stamped over the screen, then flies to its place in the band of the explanation. A single right answer
// leaves room: rays from the 2nd in a row, a gold ring from the 3rd, and more shards each time
export function answerFx(ok: boolean, place: Element | null, combo = 1): void {
  if (calm()) return;
  navigator.vibrate?.(ok ? 15 + 5 * Math.min(combo, 5) : [25, 45, 25]);
  const lines = ok ? RIGHT : WRONG;
  const el = layer(ok ? "ok" : "ng", `<i class="wash"></i>${ok && combo > 1 ? '<i class="rays"></i>' : ""}${ok ? '<i class="ring"></i>' : ""}${ok && combo > 2 ? '<i class="ring late"></i>' : ""}<svg class="big" viewBox="0 0 24 24"><g class="rim">${lines}</g><g>${lines}</g></svg>`, 1300);
  const big = el.querySelector<SVGElement>(".big");
  if (big && place) {
    const [from, to] = [big.getBoundingClientRect(), place.getBoundingClientRect()];
    const goal = `translate(${to.x + to.width / 2 - from.x - from.width / 2}px, ${to.y + to.height / 2 - from.y - from.height / 2}px) scale(${to.width / from.width})`;
    const at = (scale: number, offset: number, opacity = 1) => ({ transform: `translate(0, 0) scale(${scale})`, opacity, offset });
    big.animate([ok ? at(2.6, 0, 0) : at(1.25, 0), at(0.86, 0.22), at(1.08, 0.32), at(1, 0.4), { ...at(1, 0.62), easing: "cubic-bezier(0.6, 0, 0.9, 0.5)" }, { transform: goal, opacity: 1, offset: 0.98 }, { transform: goal, opacity: 0, offset: 1 }], { duration: 640, fill: "both" });
  }
  const heat = Math.min(combo, 6);
  if (ok) burst(el, combo > 2 ? PARTY : OK, { count: 12 + heat * 7, reach: 200 + heat * 30, delay: 130 });
  else burst(el, NG, { count: 14, reach: 190, fall: 340, delay: 170 });
  shake(ok ? 2 + heat : 8, ok ? 140 : 90);
}

// A small burst from a part of the screen, on top of whatever else is running
export function sparksAt(from: Element): void {
  if (calm()) return;
  const r = from.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "fx sparks";
  el.setAttribute("aria-hidden", "true");
  document.body.append(el);
  setTimeout(() => el.remove(), 1500);
  burst(el, GOLD, { x: 16, y: ((r.y + r.height / 2) / innerHeight) * 100, count: 26, reach: 190, ms: 1000 });
  navigator.vibrate?.([20, 40, 60]);
}

export function perfectFx(): void {
  if (calm()) return;
  const el = layer("party", '<i class="rays"></i><p class="banner"><b>全問正解！</b></p>', 3600);
  burst(el, PARTY, { x: 50, y: 40, count: 40, reach: 340, delay: 760, ms: 1200 });
  burst(el, GOLD, { x: 14, y: 62, count: 22, reach: 240, delay: 1000, ms: 1100 });
  burst(el, GOLD, { x: 86, y: 62, count: 22, reach: 240, delay: 1160, ms: 1100 });
  confetti(el, PARTY, 60, 700);
  shake(7, 740);
}

// Two doors slam shut over the screen, 開放！ is stamped on them, and they open again
export function openingFx(): void {
  if (calm()) return;
  const el = layer("opening", '<i class="door"></i><i class="door right"></i><div class="scene"><i class="rays"></i><i class="ring"></i><p><span>エキスパートモード</span><b>開放！</b></p></div>', 3300);
  burst(el, GOLD, { count: 44, reach: 380, delay: 960, ms: 1300 });
  burst(el, GOLD, { count: 26, reach: 240, delay: 1100, ms: 1200 });
  confetti(el, GOLD, 40, 1000);
  shake(8, 220);
  const end = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    el.remove();
  };
  el.addEventListener("click", end);
  const onKey = (e: KeyboardEvent) => {
    if (!el.isConnected) return document.removeEventListener("keydown", onKey, true);
    if (e.key === "Tab" || e.ctrlKey || e.metaKey || e.altKey) return;
    end(e);
  };
  document.addEventListener("keydown", onKey, true);
}
