// Effects in the look of the site: a manga impact where a button is pressed, and 始め！ before a
// game. The stamps and the running bars are plain CSS; the big moments are in celebrate.ts. None of them delays the next press, and
// none runs when the OS asks for less motion.
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Tapered strokes around a point, long and short in turn
const STROKES = Array.from({ length: 12 }, (_, i) => {
  const tip = i % 2 ? 36 : 48;
  return `<path transform="rotate(${i * 30 + 8})" d="M-3.4 -21L0 -${tip}L3.4 -21Z"/>`;
}).join("");

function impact(x: number, y: number, size: number): void {
  const el = document.createElement("div");
  el.className = "impact";
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
  el.innerHTML = `<svg viewBox="-50 -50 100 100">${STROKES}</svg>`;
  el.addEventListener("animationend", () => el.remove());
  document.body.append(el);
}

export function initEffects(): void {
  // iOS shows :active only on pages that listen for touches
  document.addEventListener("touchstart", () => {}, { passive: true });
  // before the screen's own handler, which may take the button away
  document.addEventListener(
    "click",
    (e) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>("button, .btn, .brand");
      if (!el || calm()) return;
      const r = el.getBoundingClientRect();
      const byKey = e.detail === 0; // pressed with the keyboard: no point to start from
      impact(byKey ? r.x + r.width / 2 : e.clientX, byKey ? r.y + r.height / 2 : e.clientY, el.matches(".btn, .go") ? 150 : 96);
    },
    true,
  );
}

let beginning = false;

// 始め！ sweeps over the screen; run() draws the first question while it is covered
export async function begin(tone: "red" | "ink", run: () => void): Promise<void> {
  if (beginning) return;
  if (calm()) return run();
  beginning = true;
  const el = document.createElement("div");
  el.className = `sweep ${tone}`;
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = "<b>始め！</b>";
  document.body.append(el);
  const slide = (from: number, to: number, easing: string) =>
    el.animate([from, to].map((x) => ({ transform: `translateX(${x}%) skewX(-12deg)` })), { duration: 180, easing, fill: "both" }).finished;
  try {
    await slide(-120, 0, "ease-out");
    await new Promise((done) => setTimeout(done, 260));
    run();
    await slide(0, 120, "ease-in");
  } finally {
    el.remove();
    beginning = false;
  }
}
