// このアプリについて: who runs it, what it does not promise, and thanks
import { esc } from "../core/html.ts";
import { TITLE, type Screen } from "./context.ts";
import { OPERATOR } from "./links.ts";
import { back } from "./nav.ts";
import { closeButton, header, onAct, pageTitle } from "./ui.ts";

const link = (url: string, text: string) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;

export function aboutScreen(): Screen {
  return {
    title: `このアプリについて ${TITLE}`,
    html: `${header(closeButton)}
    <main class="page help">
      ${pageTitle("このアプリについて")}
      <section>
        <p>反確道場は、${esc(OPERATOR.name)} が個人で作っている、スマブラSP の非公式ファンメイドアプリです。無料で遊べます。</p>
        <p>ご感想は X の ${link(OPERATOR.x, OPERATOR.handle)} までどうぞ。</p>
      </section>
      <section>
        <h2>おことわり</h2>
        <ul>
          <li>任天堂株式会社および関係各社とは、一切関係ありません。『大乱闘スマッシュブラザーズ SPECIAL』とキャラクター名は、各権利者の商標または登録商標です。</li>
          <li>計算には気をつけていますが、まちがいがあるかもしれません。大事な場面で使う反撃は、実機でもお試しください。</li>
          <li>このアプリを使って生じた損害については、責任を負いかねます。</li>
          <li>予告なく内容を変えたり、公開を終えたりすることがあります。</li>
          <li>個人を特定する情報は集めておらず、アクセス解析も入れていません。ただし、配信に使っている GitHub Pages の側では、接続元の IP アドレスが記録されます。</li>
        </ul>
      </section>
      <section>
        <h2>謝辞</h2>
        <p>このアプリは、地道な検証を積み重ねてきたみなさんのおかげで成り立っています。ありがとうございます。</p>
        <ul>
          <li>フレームデータ: ${link("https://ultimateframedata.com", "Ultimate Frame Data")}</li>
          <li>計算式と技の確認: ${link("https://www.ssbwiki.com", "SmashWiki")}</li>
          <li>ガーキャンと技の確認: ${link("https://wikiwiki.jp/ssbswitch/", "スマブラSP の攻略 Wiki")}</li>
          <li>書体: ${link("https://github.com/googlefonts/zen-kakugothic", "Zen Kaku Gothic New")}</li>
        </ul>
        <p>そして、遊んでくださるみなさんにも感謝します。</p>
      </section>
    </main>`,
    mount: (root) => onAct(root, { back }),
  };
}
