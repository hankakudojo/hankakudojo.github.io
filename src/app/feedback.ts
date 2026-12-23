// The way in for opinions and disputes (README「意見と異論」): one Google Form for every screen, opened in a new tab.
// Where it was opened from is filled in, and stays in sight and editable there. Nothing is sent until the player sends it.
import { DATA_VERSION } from "./links.ts";

export interface Form {
  id: string; // of https://docs.google.com/forms/d/e/{id}/viewform
  kind: string; // the entry.… number of each question, from「事前入力した URL を取得」
  question: string;
  from: string;
}

// While the ID is empty no screen links to the form, and disputes go to the issue form on GitHub
const FORM: Form = {
  id: "1FAIpQLSdhLlWSm8whE87ANCMzxmde5yL6mrReRe2FI3Xie_Z-W5JYrg",
  kind: "1094515698",
  question: "2003860368",
  from: "292588485",
};

export const FEEDBACK_ON = FORM.id !== "";

// The choice of 種類 for a dispute. Google drops the prefill unless it matches the form to the letter
export const DISPUTE = "答えや計算への異論";

export interface FeedbackSource {
  from: string; // the screen: 解説 エキスパート
  question?: string; // set for a dispute
}

export function feedbackUrl({ from, question }: FeedbackSource, form: Form = FORM): string {
  const params: [string, string][] = [["usp", "pp_url"]];
  if (question !== undefined) params.push([`entry.${form.kind}`, DISPUTE], [`entry.${form.question}`, question]);
  params.push([`entry.${form.from}`, `${from}（${DATA_VERSION}）`]);
  return `https://docs.google.com/forms/d/e/${form.id}/viewform?${params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")}`;
}

// What a dispute is about, for people and for scripts/show-question.mjs:
// ピカチュウ 横強 × マリオ［ssbu/mario/pikachu/ftilt/usmash,grab］
export function questionRef(names: string, ids: { defender: string; attacker: string; move: string; options: readonly string[] }): string {
  return `${names}［ssbu/${ids.defender}/${ids.attacker}/${ids.move}/${ids.options.join(",")}］`;
}
