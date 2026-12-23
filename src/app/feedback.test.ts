import { test } from "node:test";
import assert from "node:assert/strict";
import { DISPUTE, feedbackUrl, questionRef } from "./feedback.ts";

const form = { id: "FORM", kind: "1", question: "2", from: "3" };

test("the form opens with where it was opened from, and nothing else to fill in for an opinion", () => {
  const url = new URL(feedbackUrl({ from: "結果 ノーマル" }, form));
  assert.equal(url.origin + url.pathname, "https://docs.google.com/forms/d/e/FORM/viewform");
  assert.deepEqual([...url.searchParams], [["usp", "pp_url"], ["entry.3", "結果 ノーマル（dev）"]]);
});

test("a dispute carries its kind and the question, with the counterattacks that were on show", () => {
  const question = questionRef("ピカチュウ 横強 × マリオ", { defender: "mario", attacker: "pikachu", move: "ftilt", options: ["usmash", "grab"] });
  assert.equal(question, "ピカチュウ 横強 × マリオ［ssbu/mario/pikachu/ftilt/usmash,grab］");
  const { searchParams } = new URL(feedbackUrl({ from: "解説", question }, form));
  assert.equal(searchParams.get("entry.1"), DISPUTE);
  assert.equal(searchParams.get("entry.2"), question);
});
