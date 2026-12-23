// 自キャラ選択 and 特訓の相手
import { percent } from "../core/format.ts";
import { answeredCount } from "../core/game.ts";
import { esc } from "../core/html.ts";
import { matches } from "../core/kana.ts";
import { trainingOpponents } from "../titles/ssbu/question.ts";
import { asDefender } from "../titles/ssbu/rules.ts";
import { openDaily, openQuiz, openTraining } from "./actions.ts";
import { chosenDefender, data, defenderName, fighterName, QUIZ_NAME, today, TITLE, type Screen } from "./context.ts";
import { back, go, type Then } from "./nav.ts";
import { getGame, lastTraining, setDefender, trainingCounts, trainingRecords } from "./state.ts";
import { breakable, closeButton, header, icon, onAct, pageTitle, rowButton } from "./ui.ts";

function searchBox(total: number): string {
  return `<div class="search">
    <label class="sr" for="q">キャラ名で検索（ひらがな可）</label>
    <div class="field">${icon.search}<input id="q" type="search" placeholder="キャラ名で検索（ひらがな可）" autocomplete="off" enterkeyhint="search"></div>
    <p class="sr" data-count aria-live="polite">全 ${total} キャラ、ファイター番号順</p>
  </div>`;
}

// Filter the list as the user types; names are matched by data-name
function mountSearch(root: HTMLElement): void {
  const input = root.querySelector<HTMLInputElement>("#q");
  const items = [...root.querySelectorAll<HTMLElement>("[data-name]")];
  const count = root.querySelector<HTMLElement>("[data-count]");
  const empty = root.querySelector<HTMLElement>("[data-empty]");
  const total = items.length;
  input?.addEventListener("input", () => {
    let shown = 0;
    for (const el of items) {
      const hit = matches(el.dataset["name"] ?? "", input.value);
      el.hidden = !hit;
      if (hit) shown++;
    }
    if (count) count.textContent = `${shown === total ? "全 " : ""}${shown} キャラ`;
    if (empty) empty.hidden = shown > 0;
  });
}

const playable = (id: string) => (data.oos.get(id)?.length ?? 0) > 0 && asDefender(id) === id;

// What the fighter is chosen for: the list may come up on the way to a game
function purpose(then?: Then): string {
  const opponent = then?.kind === "train" ? then.opponent : then?.kind === "daily" || then?.kind === "daily-ox" ? data.schedule[today() - 1]?.opponent : undefined;
  if (opponent) return `${fighterName(opponent)}の技に反撃するキャラを選んでください。`;
  if (then?.kind === "ox" || then?.kind === "random") return `${QUIZ_NAME[then.kind]}で、反撃に使うキャラを選んでください。`;
  return "反撃に使うキャラを選んでください。";
}

export function charScreen(then?: Then): Screen {
  const current = chosenDefender();
  const fighters = [...data.fighters.values()].filter((f) => playable(f.id));
  const items = fighters
    .map((f) => {
      const on = f.id === current;
      return `<button type="button" class="pick" data-act="pick" data-id="${esc(f.id)}" data-name="${esc(defenderName(f.id))}"${on ? ' aria-current="true"' : ""}><span>${breakable(defenderName(f.id))}</span>${on ? icon.check : ""}</button>`;
    })
    .join("");
  return {
    title: `自キャラ選択 ${TITLE}`,
    html: `${header(closeButton)}
    ${pageTitle("自キャラ選択")}
    <p class="purpose">${esc(purpose(then))}${current ? "" : "<wbr><span>あとから変更できます。</span>"}</p>
    ${searchBox(fighters.length)}
    <div class="grid2">${items}</div>
    <p class="empty-list" data-empty hidden>該当するキャラがいません</p>`,
    mount(root) {
      mountSearch(root);
      onAct(root, {
        back,
        pick: (el) => {
          const id = el.dataset["id"] ?? "";
          setDefender(id);
          if (then?.kind === "daily" || then?.kind === "daily-ox") openDaily(then.kind, today(), { replace: true });
          else if (then?.kind === "train") openTraining(then.opponent, { replace: true });
          else if (then) openQuiz(then.kind, { replace: true });
          else back();
        },
      });
    },
  };
}

export function trainScreen(): Screen {
  const defender = chosenDefender();
  const records = defender ? trainingRecords(defender) : {};
  const opponents = trainingOpponents(data);
  const last = lastTraining();
  const pending = getGame("training");
  // a set in progress first, or else the last opponent
  const shortcut =
    pending && pending.phase !== "done"
      ? rowButton({
          act: "resume",
          title: `${fighterName(pending.opponent)}対面`,
          detail: `途中 ${answeredCount(pending)} / ${pending.moves.length}${pending.defender === defender ? "" : ` ・ 自キャラ ${esc(defenderName(pending.defender))}`}`,
          label: "再開",
          aria: `途中の特訓 ${fighterName(pending.opponent)}対面の続きを解く`,
        })
      : defender && last && last.defender === defender
        ? rowButton({
            act: "retry-last",
            title: `${fighterName(last.opponent)}対面`,
            detail: `前回 ${last.marks.filter(Boolean).length} / ${last.marks.length}`,
            label: "再挑戦",
            aria: `前回の相手 ${fighterName(last.opponent)} に再挑戦`,
          })
        : "";
  const items = opponents
    .map(({ fighter, moves }) => {
      const r = records[fighter.id];
      const rate = r && r.answered > 0 ? percent(r.correct, r.answered) : null;
      const state = r?.perfect ? " ・ 全問正解" : rate === null ? "" : ` ・ 正答率 ${rate}%`;
      const bar = rate === null ? "" : `<i><i style="width:${r?.perfect ? 100 : rate}%"></i></i>`; // 正答率: red until a perfect set
      return `<button type="button" class="foe${r?.perfect ? " done" : ""}" data-act="start" data-id="${esc(fighter.id)}" data-name="${esc(fighter.name)}">
        <b>${breakable(fighter.name)}</b><span class="num">${moves} 問${state}</span>${bar}
      </button>`;
    })
    .join("");
  const { tried, perfect } = trainingCounts(defender);
  const count = (label: string, n: number) => `<div><span>${label}</span><b class="num">${n}<small> / ${opponents.length}</small></b></div>`;
  return {
    title: `特訓の相手 ${TITLE}`,
    html: `${header(closeButton)}
    ${pageTitle("特訓の相手")}
    <div class="stats tally">${count("挑戦済", tried)}${count("全問正解", perfect)}</div>
    ${searchBox(opponents.length)}
    ${shortcut ? `<div class="shortcut">${shortcut}</div>` : ""}
    <div class="grid2 foes">${items}</div>
    <p class="empty-list" data-empty hidden>該当するキャラがいません</p>`,
    mount(root) {
      mountSearch(root);
      onAct(root, {
        back,
        start: (el) => openTraining(el.dataset["id"] ?? ""),
        "retry-last": () => last && openTraining(last.opponent),
        resume: () => go({ name: "play", mode: "training" }),
      });
    },
  };
}
