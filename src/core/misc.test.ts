import { test } from "node:test";
import assert from "node:assert/strict";
import { formatCountdown, formatTime, percent, signed } from "./format.ts";
import { matches, searchKey } from "./kana.ts";
import { postToXUrl, shareText } from "./share.ts";
import { createStore } from "./storage.ts";

test("time formats", () => {
  assert.equal(formatTime(112_000), "1:52");
  assert.equal(formatTime(5_900), "0:05");
  assert.equal(formatTime(3_723_000), "1:02:03");
  assert.equal(formatCountdown(8 * 3_600_000 + 12 * 60_000 + 45_000), "08:12:45");
  assert.equal(formatCountdown(500), "00:00:01");
  assert.equal(percent(21, 27), 78);
  assert.equal(percent(1, 0), 0);
  assert.equal(signed(-13), "−13");
  assert.equal(signed(2), "+2");
});

test("search accepts hiragana, width and separators", () => {
  assert.ok(matches("ルイージ", "るいーじ"));
  assert.ok(matches("キャプテン・ファルコン", "きゃぷてんふぁ"));
  assert.ok(matches("Mr.ゲーム&ウォッチ", "ｍｒげーむ"));
  assert.ok(matches("むらびと", "ムラビト"));
  assert.ok(matches("マリオ", ""));
  assert.ok(!matches("マリオ", "るいーじ"));
  assert.equal(searchKey(" Mii 剣術タイプ "), "mii剣術タイプ");
});

test("the share text of README「成績と比べ合い」", () => {
  const input = {
    title: "反確道場 SP",
    game: "#12",
    opponent: "マリオ",
    defender: "ルイージ",
    marks: [true, false, true, true, true],
    timeMs: 112_000,
    streak: 4,
    tags: ["反確道場", "スマブラSP"],
    url: "https://hankakudojo.github.io/ssbu/12/",
  };
  const text = shareText(input);
  assert.equal(
    text,
    "🥋 反確道場 SP #12\nマリオ対面（ルイージ使用）\n\n🟩 🟥 🟩 🟩 🟩\n🎯 4/5 正解 ⏱ 1:52 🔥 4日連続\n\n反撃確定を見極めろ！\n#反確道場 #スマブラSP\nhttps://hankakudojo.github.io/ssbu/12/",
  );
  assert.ok(shareText({ ...input, marks: [true, true], streak: 1 }).includes("\n🏆 2/2 全問正解！ ⏱ 1:52\n\n"));
  const { opponent, timeMs, streak, ...rest } = input; // the other modes: no time and no streak
  assert.ok(shareText({ ...rest, opponent, game: "特訓" }).startsWith("🥋 反確道場 SP 特訓\nマリオ対面（ルイージ使用）\n\n🟩 🟥 🟩 🟩 🟩\n🎯 4/5 正解\n\n"));
  assert.ok(shareText({ ...rest, game: "ランダム5問クイズ" }).startsWith("🥋 反確道場 SP ランダム5問クイズ\nルイージ使用\n\n"));
  assert.ok(postToXUrl(text).startsWith("https://x.com/intent/post?text=%F0%9F%A5%8B"));
});

test("the store keeps JSON, survives bad values and works without storage", () => {
  const backing = new Map<string, string>();
  const backend = {
    getItem: (k: string) => backing.get(k) ?? null,
    setItem: (k: string, v: string) => void backing.set(k, v),
    removeItem: (k: string) => void backing.delete(k),
  };
  const store = createStore("t:", backend);
  store.set("a", { x: 1 });
  assert.deepEqual(createStore("t:", backend).get("a", null), { x: 1 });
  backing.set("t:bad", "{");
  assert.equal(store.get("bad", 7), 7);
  store.remove("a");
  assert.equal(store.get("a", null), null);

  const memoryOnly = createStore("t:", null);
  memoryOnly.set("b", [1]);
  assert.deepEqual(memoryOnly.get("b", []), [1]);

  const full = createStore("t:", { ...backend, setItem: () => { throw new Error("quota"); } });
  full.set("c", 3);
  assert.equal(full.get("c", 0), 3);
});

test("a store reads storage every time, so another tab's write is not lost", () => {
  const data = new Map<string, string>();
  const backend = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
  const a = createStore("p:", backend);
  const b = createStore("p:", backend);
  a.set("log", { 1: true });
  b.set("log", { ...b.get<Record<string, boolean>>("log", {}), 2: true });
  a.set("log", { ...a.get<Record<string, boolean>>("log", {}), 3: true });
  assert.deepEqual(Object.keys(b.get("log", {})), ["1", "2", "3"]);
});
