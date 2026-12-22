// The app shell: draws the screen for each history entry, routes keys to it,
// and keeps the countdowns ticking (a new day redraws the screens that show today).
import { msUntilNextPuzzle } from "../core/day.ts";
import { formatCountdown } from "../core/format.ts";
import { aboutScreen } from "./about.ts";
import { today, type Screen } from "./context.ts";
import { initEffects } from "./effects.ts";
import { helpScreen } from "./help.ts";
import { introScreen } from "./intro.ts";
import { currentRoute, initNav, type Route } from "./nav.ts";
import { charScreen, trainScreen } from "./pickers.ts";
import { playScreen } from "./play.ts";
import { quizResultScreen, resultScreen, trainResultScreen } from "./results.ts";
import { STORE_PREFIX } from "./state.ts";
import { topScreen } from "./top.ts";

function build(route: Route): Screen {
  switch (route.name) {
    case "top":
      return topScreen();
    case "help":
      return helpScreen();
    case "about":
      return aboutScreen();
    case "char":
      return charScreen(route.then);
    case "intro":
      return introScreen({ training: route.opponent, quiz: route.quiz });
    case "play":
      return playScreen(route.mode);
    case "result":
      return resultScreen(route.number);
    case "train":
      return trainScreen();
    case "train-result":
      return trainResultScreen();
    case "random-result":
      return quizResultScreen("random");
    case "ox-result":
      return quizResultScreen("ox");
    default:
      return topScreen(); // the browser's history may hold a screen that no longer exists
  }
}

let onKey: Screen["onKey"] = undefined;
let shownDay = 0;

function render(route: Route): void {
  const app = document.querySelector<HTMLElement>("#app");
  if (!app) return;
  const screen = build(route);
  const el = document.createElement("div");
  el.className = "screen";
  el.innerHTML = screen.html;
  app.replaceChildren(el);
  window.scrollTo(0, 0);
  document.title = screen.title ?? document.title;
  onKey = undefined;
  screen.mount?.(el);
  onKey = screen.onKey;
  shownDay = today();
  // move focus to the screen's heading, so screen readers start from the new screen
  if (el.isConnected) el.querySelector<HTMLElement>('[tabindex="-1"]')?.focus({ preventScroll: true });
}

export function startApp(): void {
  document.addEventListener("keydown", (e) => {
    if (e.isComposing || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("input, textarea, select, a")) return;
    if (onKey?.(e)) e.preventDefault();
  });
  setInterval(() => {
    const route = currentRoute();
    if (today() !== shownDay && ["top", "intro", "result"].includes(route.name)) {
      render(route);
      return;
    }
    const left = formatCountdown(msUntilNextPuzzle(new Date()));
    document.querySelectorAll("[data-countdown]").forEach((el) => {
      el.textContent = left;
    });
  }, 1000);
  // another tab saved a result or a game: redraw the screens that show records (not a game in progress)
  window.addEventListener("storage", (e) => {
    const route = currentRoute();
    if ((e.key === null || e.key.startsWith(STORE_PREFIX)) && ["top", "result", "train", "train-result", "random-result", "ox-result"].includes(route.name)) render(route);
  });
  initEffects();
  initNav(render);
}
