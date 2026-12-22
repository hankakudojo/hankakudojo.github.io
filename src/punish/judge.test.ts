import { test } from "node:test";
import assert from "node:assert/strict";
import { judge } from "./judge.ts";

test("a counterattack landing on the limit is guaranteed", () => {
  const [onLimit, late] = judge([
    { id: "a", name: "A", frames: 13, limit: 13 },
    { id: "b", name: "B", frames: 14, limit: 13 },
  ]);
  assert.equal(onLimit?.punishes, true);
  assert.equal(onLimit?.margin, 0);
  assert.equal(late?.punishes, false);
  assert.equal(late?.margin, -1);
});
