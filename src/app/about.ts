// このアプリについて: who runs it, what it does not promise, and thanks
import { esc } from "../core/html.ts";
import { ADS_ON } from "./ads.ts";
import { TITLE, type Screen } from "./context.ts";
import { FEEDBACK_ON, feedbackUrl } from "./feedback.ts";
import { OPERATOR } from "./links.ts";
import { back } from "./nav.ts";
import { closeButton, header, onAct, pageTitle } from "./ui.ts";

const link = (url: string, text: string) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;

// Shown only while there is an ad. What the money is for is said here and never beside the ad (AdSense's rule)
const adsSection = () => `<section>
        <h2>広告について</h2>
        <p>画面の下に、広告を1枚だけ置いています。収益は、このアプリの開発と運営にかかる費用に主に用います。</p>
        <p>広告の配信には Google を利用しています。Google などの事業者は Cookie を使い、このサイトや他のサイトへの訪問にもとづいて広告を表示することがあります。${link("https://myadcenter.google.com/", "Google の広告設定")}で、パーソナライズを無効にできます。</p>
      </section>`;

export function aboutScreen(): Screen {
  return {
    title: `このアプリについて ${TITLE}`,
    html: `${header(closeButton)}
    <main class="page help">
      ${pageTitle("このアプリについて")}
      <section>
        <p>反確道場は、${esc(OPERATOR.name)} が個人で作っている、スマブラSP の非公式ファンメイドアプリです。無料で遊べます。</p>
        <p>${FEEDBACK_ON ? `ご意見・ご感想は、${link(feedbackUrl({ from: "このアプリについて" }), "こちらのフォーム")}か、` : "ご感想は "}X の ${link(OPERATOR.x, OPERATOR.handle)} までどうぞ。</p>
      </section>
      <section>
        <h2>おことわり</h2>
        <ul>
          <li>任天堂株式会社および関係各社とは、一切関係ありません。</li>
          <li>計算には気をつけていますが、まちがいがあるかもしれません。大事な場面で使う反撃は、実機でもお試しください。</li>
          <li>このアプリを使って生じた損害については、責任を負いかねます。</li>
          <li>予告なく内容を変えたり、公開を終えたりすることがあります。</li>
          <li>${ADS_ON ? "運営者は、個人を特定する情報を集めておりません。" : "個人を特定する情報は集めておりません。"}</li>
        </ul>
      </section>
      ${ADS_ON ? adsSection() : ""}
      <section>
        <h2>謝辞</h2>
        <p>このアプリは、地道な検証を積み重ねてきたみなさんのおかげで成り立っています。ありがとうございます。</p>
        <ul>
          <li>計算式と技の確認: ${link("https://www.ssbwiki.com", "SmashWiki")}</li>
          <li>ガーキャンと技の確認: ${link("https://wikiwiki.jp/ssbswitch/", "スマブラSP の攻略 Wiki")}</li>
        </ul>
        <p>そして、遊んでくださるみなさんにも感謝します。</p>
      </section>
    </main>`,
    mount: (root) => onAct(root, { back }),
  };
}
