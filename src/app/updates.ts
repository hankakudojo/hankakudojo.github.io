// 最近のアプデ: what changed, and answers to what players wrote. The text is in updates-log.ts
import { TITLE, type Screen } from "./context.ts";
import { back } from "./nav.ts";
import { closeButton, header, onAct, pageTitle, siteFoot } from "./ui.ts";
import { ANSWERS, UPDATES } from "./updates-log.ts";

export function updatesScreen(): Screen {
  return {
    title: `最近のアプデ ${TITLE}`,
    html: `${header(closeButton)}
    <main class="page help">
      ${pageTitle("最近のアプデ")}
      <section>
        <h2>アプデ内容</h2>
        ${UPDATES.map((u) => `<h3 class="num">${u.date}</h3>
        <ul>${u.items.map((i) => `<li>${i}</li>`).join("")}</ul>`).join("")}
      </section>
      <section>
        <h2>質問と回答</h2>
        <p>いただいたご意見を、計算と攻略の資料で確かめました。裏づけの取れたものだけを直しています。</p>
        ${ANSWERS.map(({ q, a }) => `<h3>${q}</h3>
        <p>${a}</p>`).join("")}
      </section>
    </main>
    ${siteFoot("最近のアプデ")}`,
    mount: (root) => onAct(root, { back }),
  };
}
