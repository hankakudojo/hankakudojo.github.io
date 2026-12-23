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
        <p>いただいたご意見を、計算と攻略の資料で確かめました。答えや F は、裏づけの取れたものだけを直しています。「反撃に使わない」というご意見は、裏づけがなくても、選択肢に出る回数を減らして対応しています。</p>
        ${ANSWERS.map(({ q, a }) => `<h3>${q}</h3>
        <p>${a}</p>`).join("")}
      </section>
    </main>
    ${siteFoot("最近のアプデ")}`,
    mount: (root) => onAct(root, { back }),
  };
}
