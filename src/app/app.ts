// The app shell: draws the screen for each history entry, routes keys to it,
// and keeps the countdowns ticking (a new day redraws the screens that show today).
import { msUntilNextPuzzle } from "../core/day.ts";
import { formatCountdown } from "../core/format.ts";
import { isOx } from "../core/game.ts";
import { aboutScreen } from "./about.ts";
import { clearFx } from "./celebrate.ts";
import { expertOpen, FORMAT, today, topSide, type Screen } from "./context.ts";
import { initEffects } from "./effects.ts";
import { cheerOpening } from "./expert.ts";
import { helpScreen } from "./help.ts";
import { introScreen } from "./intro.ts";
import { currentRoute, go, initNav, type Route } from "./nav.ts";
import { charScreen, trainScreen } from "./pickers.ts";
import { playScreen } from "./play.ts";
import { quizResultScreen, resultScreen, trainResultScreen } from "./results.ts";
import { setExpertSeen, STORE_PREFIX } from "./state.ts";
import { topScreen } from "./top.ts";
import { updatesScreen } from "./updates.ts";

// The screens of エキスパートモード. The browser's history may lead to one before it is open
function isExpert(route: Route): boolean {
  switch (route.name) {
    case "train":
    case "train-result":
    case "random-result":
      return true;
    case "intro":
      return route.quiz !== "ox" && route.daily !== "daily-ox";
    case "play":
      return !isOx(route.mode);
    default:
      return false;
  }
}

// エキスパートモード is dark all through: its side of the top, the pages opened from there, and its results
function isDark(route: Route): boolean {
  switch (route.name) {
    case "result":
      return route.daily !== "daily-ox";
    case "top":
    case "char":
    case "help":
    case "updates":
    case "about":
      return topSide() === "daily";
    default:
      return isExpert(route);
  }
}

function build(route: Route): Screen {
  if (isExpert(route)) {
    if (!expertOpen()) return { html: "", mount: () => go({ name: "top" }, { replace: true }) };
    setExpertSeen();
  }
  switch (route.name) {
    case "top":
      return topScreen();
    case "help":
      return helpScreen();
    case "updates":
      return updatesScreen();
    case "about":
      return aboutScreen();
    case "char":
      return charScreen(route.then);
    case "intro":
      return introScreen({ training: route.opponent, quiz: route.quiz, daily: route.daily });
    case "play":
      return playScreen(route.mode);
    case "result":
      return resultScreen(route.number, route.daily);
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
  clearFx();
  const screen = build(route);
  const el = document.createElement("div");
  el.className = "screen";
  el.innerHTML = screen.html;
  const dark = isDark(route);
  const mode = el.querySelector(".in-mode");
  if (mode) {
    mode.textContent = FORMAT[dark ? "daily" : "daily-ox"];
    mode.classList.toggle("expert", dark);
  }
  app.replaceChildren(el);
  document.documentElement.classList.toggle("dark", dark);
  window.scrollTo(0, 0);
  document.title = screen.title ?? document.title;
  onKey = undefined;
  screen.mount?.(el);
  onKey = screen.onKey;
  if (el.isConnected && el.querySelector(".expert-note.open")) cheerOpening();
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
