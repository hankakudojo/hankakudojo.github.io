// Screens are entries in the browser history (README「操作」): the phone's back button moves
// between screens instead of leaving the site. Inside a game, steps replace the entry, so back
// returns to the top with the game saved, and an answered question cannot be reopened.
import type { Daily, Mode, Quiz } from "../core/game.ts";

export type Then = { kind: Daily } | { kind: "train"; opponent: string } | { kind: Quiz };

export type Route =
  | { name: "top" }
  | { name: "help" }
  | { name: "updates" }
  | { name: "about" }
  | { name: "char"; then?: Then }
  | { name: "intro"; opponent?: string; quiz?: Quiz; daily?: Daily } // with an opponent: 特訓; none of them: 今日のお題 in 4択
  | { name: "play"; mode: Mode }
  | { name: "result"; number: number; daily?: Daily } // 4択 unless it says so
  | { name: "train" }
  | { name: "train-result" }
  | { name: "random-result" }
  | { name: "ox-result" };

interface Entry {
  route: Route;
  depth: number; // entries of ours below this one
  below?: Route["name"]; // the screen right below
}

let current: Entry = { route: { name: "top" }, depth: 0 };
let show: (route: Route) => void = () => {};
// Depth of the entry this page was loaded on. Only entries above it are known to be ours:
// after a reload the browser may hold anything below, so we never go back past it.
let base = 0;
let homing = false;

function isEntry(v: unknown): v is Entry {
  const e = v as Partial<Entry> | null;
  return !!e && typeof e.depth === "number" && !!e.route && typeof e.route.name === "string";
}

export function currentRoute(): Route {
  return current.route;
}

export function initNav(render: (route: Route) => void): void {
  show = render;
  if (isEntry(history.state)) current = history.state;
  base = current.depth;
  // a share page /ssbu/12/ opens the app at /ssbu/
  const path = location.pathname.replace(/\/\d+\/?$/, "/");
  history.replaceState(current, "", path + location.search + location.hash); // the hash: see visits.ts
  window.addEventListener("popstate", (e) => {
    moving = false;
    current = isEntry(e.state) ? e.state : { route: { name: "top" }, depth: 0 };
    base = Math.min(base, current.depth);
    if (homing && current.route.name !== "top") {
      homing = false;
      return go({ name: "top" }, { replace: true });
    }
    homing = false;
    show(current.route);
  });
  show(current.route);
}

export function go(route: Route, opts: { replace?: boolean } = {}): void {
  const below = opts.replace ? current.below : current.route.name;
  current = { route, depth: opts.replace ? current.depth : current.depth + 1, ...(below ? { below } : {}) };
  if (opts.replace) history.replaceState(current, "");
  else history.pushState(current, "");
  show(route);
}

// Back one screen, or to the top when there is nothing of ours behind
// set while history.back()/go() is under way; a second press then would leave the site
let moving = false;
function startMove(): boolean {
  if (moving) return false;
  moving = true;
  setTimeout(() => (moving = false), 1000); // in case popstate never comes
  return true;
}

export function back(): void {
  if (current.depth > base) {
    if (startMove()) history.back();
  } else go({ name: "top" }, { replace: true });
}

// To a screen that may be the one right below, in which case going back avoids stacking it twice
export function backTo(route: Route): void {
  if (current.below === route.name && current.depth > base) back();
  else go(route, { replace: true });
}

// Back to the lowest entry of ours, shown as the top, so the history does not pile up
export function home(): void {
  const steps = current.depth - base;
  if (steps > 0) {
    if (!startMove()) return;
    homing = true;
    history.go(-steps);
  } else {
    go({ name: "top" }, { replace: true });
  }
}

// Show the current route again, e.g. after a step of a game
export function refresh(): void {
  show(current.route);
}
