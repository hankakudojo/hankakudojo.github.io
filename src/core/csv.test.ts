import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv } from "./csv.ts";

test("parses rows into objects keyed by the header", () => {
  assert.deepEqual(parseCsv("id,name\nmario,マリオ\nlink,リンク\n"), [
    { id: "mario", name: "マリオ" },
    { id: "link", name: "リンク" },
  ]);
});

test("accepts CRLF and keeps empty values", () => {
  assert.deepEqual(parseCsv("a,b,c\r\n1,,3\r\n"), [{ a: "1", b: "", c: "3" }]);
});

test("rejects a row with a stray comma", () => {
  assert.throws(() => parseCsv("a,b\n1,2,3\n"), /line 2: 3 fields, expected 2/);
});
