// Visitor counts through GoatCounter (README「計測」): page views, and how often a quiz is finished, a result shared
// or the feedback form opened.
// No cookies and no browser storage; answers and records are never sent. The site works the same when it is blocked.
// Opening /ssbu/#toggle-goatcounter stops (or resumes) the counting of that one browser: the script looks for the hash

const ENDPOINT = "https://yuyatagu.goatcounter.com/count";
// A fixed version with its hash, so that the browser refuses the script if it is ever altered
const SCRIPT = "https://gc.zgo.at/count.v5.js";
const HASH = "sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ";
// Only the published site counts: not development, a preview, or a copy of this repository elsewhere
const HOST = "hankakudojo.github.io";

interface GoatCounter {
  path?: () => string;
  count?: (vars: { path: string; title: string; event: true }) => void;
}
declare global {
  interface Window {
    goatcounter?: GoatCounter;
  }
}

const EVENTS = {
  "finish-daily": "今日のお題（エキスパート）を解き終えた",
  "finish-daily-ox": "今日のお題（ノーマル）を解き終えた",
  "finish-training": "特訓を解き終えた",
  "finish-random": "ランダム5問クイズを解き終えた",
  "finish-ox": "○×クイズドリルを解き終えた",
  "share-x": "「X に投稿」を押した",
  "share-copy": "「共有」「結果をコピー」を押した",
  dispute: "「この問題に異論あり」を押した",
  feedback: "「ご意見・ご感想」を押した",
} as const;

// Counts this visit once the script has loaded, and from then on the clicks on elements with data-count.
// Call it before the app starts
export function countVisit(): void {
  if (location.hostname !== HOST) return;
  // The address now: the app soon turns /ssbu/12/ of a shared link into /ssbu/. Without the query, where X and others
  // put their own marks
  const path = location.pathname;
  window.goatcounter = { path: () => path };
  const script = document.createElement("script");
  script.async = true;
  script.src = SCRIPT;
  script.crossOrigin = "anonymous";
  script.integrity = HASH;
  script.dataset["goatcounter"] = ENDPOINT;
  document.head.append(script);
  document.addEventListener("click", (e) => {
    const name = (e.target as Element | null)?.closest<HTMLElement>("[data-count]")?.dataset["count"];
    if (name && name in EVENTS) countEvent(name as keyof typeof EVENTS);
  });
}

export function countEvent(name: keyof typeof EVENTS): void {
  window.goatcounter?.count?.({ path: name, title: EVENTS[name], event: true });
}
