// Pieces shared by the screens: icons, headers and the footer
import { esc } from "../core/html.ts";
import { FEEDBACK_ON, feedbackUrl } from "./feedback.ts";
import { OPERATOR } from "./links.ts";
import { go, home } from "./nav.ts";

const svg = (body: string, size = 22, width = 1.8) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const icon = {
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>', 22, 2),
  chevron: svg('<path d="M9 5l7 7-7 7"/>', 16, 2.4),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 20, 2.6),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>', 18, 2),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 20, 2),
  right: svg('<circle cx="12" cy="12" r="8"/>', 28, 3),
  wrong: svg('<path d="M5 5l14 14M19 5L5 19"/>', 28, 3),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 16, 2.2),
  flag: svg('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>', 16, 1.8),
  talk: svg('<path d="M4 5h16v11h-9l-4 4v-4H4z"/>', 16, 1.8),
};

// The header is the same on every screen: the logo keeps its place at the top left and leads home
// (onAct handles it). Beside it, the mode (app.ts fills it in), but not in a game, where the right side says what is played.
// `right` is 最近のアプデ and 遊び方 on the top, × on a page, or what is being played in a game.
export function header(right: string, below = ""): string {
  return `<header class="bar">
    <div class="row">
      <a class="brand" href="./" data-act="home" aria-label="反確道場 ホームへ"><span class="name">反確道場</span></a>
      ${below ? "" : '<span class="in-mode"></span>'}
      ${right}
    </div>
    ${below}
  </header>`;
}

export const closeButton = `<button type="button" class="icon-btn" data-act="back" aria-label="前の画面に戻る">${icon.close}</button>`;

// The name of a page, below the header
export const pageTitle = (title: string) => `<h1 class="page-title" tabindex="-1">${esc(title)}</h1>`;

// 今日のお題 #12 ・ ノーマル, above a heading, as on the card of the top
export function modeLabel(name: string, number?: number, format = ""): string {
  return `<p class="mode num"><span class="tag${number === undefined ? "" : " tag-red"}">${name}</span>${number === undefined ? "" : `#${number}${format && ` ・ ${format}`}`}</p>`;
}

// ご意見・ご感想, from the named screen (README「意見と異論」)
const feedbackLink = (from: string, text: string, cls = "") =>
  FEEDBACK_ON ? `<a${cls} href="${esc(feedbackUrl({ from }))}" target="_blank" rel="noopener" data-count="feedback">${text}</a>` : "";

// Below the share buttons of a result: the moment there is something to say
export const feedbackRow = (from: string) => feedbackLink(from, `${icon.talk}ご意見・ご感想`, ' class="text-link feedback"');

export function siteFoot(from: string): string {
  const feedback = feedbackLink(from, "ご意見・ご感想");
  return `<footer class="site-foot">
    運営 ${esc(OPERATOR.name)}（<a href="${OPERATOR.x}" target="_blank" rel="noopener">X ${esc(OPERATOR.handle)}</a>）・ <button type="button" class="link" data-act="about">このアプリについて</button>${feedback && ` ・ ${feedback}`}<br>
    非公式のファンメイドツールです。<wbr>任天堂株式会社とは関係ありません。
  </footer>`;
}

// ○ and × of an answered question; the size comes from the stylesheet
export const markIcon = (ok: boolean) => (ok ? icon.right : icon.wrong);

// 横強（長押し） -> 横強 and （長押し）: how the move is entered, or its own name
export function splitForm(name: string): [base: string, form: string] {
  const [, base = name, form = ""] = /^(.+?)(（.+）)$/.exec(name) ?? [];
  return [base, form];
}

// ガード解除弱（短押し） -> ガード解除, 弱 and （短押し）
function splitPrefix(name: string): [prefix: string, rest: string, form: string] {
  const [base, form] = splitForm(name);
  const [, prefix = "", rest = base] = /^(ガード解除|ジャンプ)(.+)$/.exec(base) ?? [];
  return [prefix, rest, form];
}

// ガード解除弱（短押し） -> a small ガード解除 before a bold 弱, so options that share the prefix differ at a glance,
// and a small （短押し） after it
export function optionName(name: string): string {
  const [prefix, rest, form] = splitPrefix(name);
  return `${prefix ? `<span class="prefix">${prefix}</span>` : ""}<b>${esc(rest)}</b>${form ? `<small class="form">${esc(form)}</small>` : ""}`;
}

// ドンキーコングの ダッシュ攻撃 をガード, or ロイの 上スマ で反撃: the two sides of a question, in the same words and sizes
// `beside` is the move on the other side: when either name is long, both are set smaller
export function movePhrase(who: string, name: string, tail: string, beside = ""): string {
  const [prefix, rest, form] = splitPrefix(name);
  return `<span class="op">${esc(who)}の${prefix ? `<wbr><span class="pre">${prefix}</span>` : ""}</span><span class="mv${[rest, splitPrefix(beside)[1]].some((n) => [...n].length > 4) ? " long" : ""}">${esc(rest)}</span>${form ? `<span class="form">${esc(form)}</span>` : ""}<span class="gd">${tail}</span>`;
}

// The opponent's move, on the slanted panel that opens every question. In 解説 it is a strip, with the frame
// advantage at its end
export function foePanel(foe: string, move: string, beside = ""): string {
  return `<div class="foe-panel"><h1 class="q-move" tabindex="-1">${movePhrase(foe, move, "をガード", beside)}</h1></div>`;
}

// A name that may break only at ・, spaces and the like, and before （; or a text, after the given characters
const nameParts = (name: string, at = "・\\s&/") => name.match(new RegExp(`（?[^${at}（]+[${at}]*|[${at}]+`, "g")) ?? [name];
export const breakable = (name: string, at?: string) => nameParts(name, at).map(esc).join("<wbr>");

// Longest part in characters, from which the stylesheet sizes a large name so that no word is cut
export const longestPart = (name: string) => Math.max(...nameParts(name).map((p) => [...p.trim()].length));

// A large name followed by 対面, which never stands on a line of its own
export const facing = (name: string) => {
  const parts = nameParts(name).map(esc);
  const last = parts.pop() ?? "";
  return [...parts, `<span>${last}<small>対面</small></span>`].join("<wbr>");
};

// A full-width button that opens another screen: title, one line of detail, chevron. Dark when it leads to エキスパートモード
export function rowButton(opts: { act: string; title: string; detail: string; label?: string; aria?: string; dark?: boolean; main?: boolean }): string {
  return `<button type="button" class="row-btn${opts.dark ? " dark" : ""}${opts.main ? " main" : ""}" data-act="${opts.act}"${opts.aria ? ` aria-label="${esc(opts.aria)}"` : ""}>
    <span class="t"><b>${breakable(opts.title)}</b><span class="num">${opts.detail}</span></span>${opts.label ? `<span class="lb">${opts.label}</span>` : ""}${icon.chevron}
  </button>`;
}

// The logo and the footer work on every screen
const SHARED: Record<string, () => void> = { home, about: () => go({ name: "about" }) };

// One click handler per screen: elements say what they do with data-act
export function onAct(root: HTMLElement, handlers: Record<string, (el: HTMLElement, e: Event) => void>): void {
  root.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-act]");
    if (!el || !root.contains(el)) return;
    const act = el.dataset["act"] ?? "";
    const handler = handlers[act] ?? SHARED[act];
    if (!handler) return;
    e.preventDefault();
    if (el.getAttribute("aria-disabled") === "true") return;
    handler(el, e);
  });
}

// Enter moves the game on from anywhere, except on another focused control (an option, ×,
// 計算をすべて表示), which it presses as usual
export function pressesOther(e: KeyboardEvent, act: string): boolean {
  const control = (e.target as HTMLElement | null)?.closest?.<HTMLElement>("button, summary");
  return !!control && control.dataset["act"] !== act;
}
