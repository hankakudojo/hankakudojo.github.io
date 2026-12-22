// Load data/ssbu from disk for the scripts, through the same parser the site uses
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseData } from "../../src/titles/ssbu/data.ts";

export const DATA_DIR = path.resolve(import.meta.dirname, "..", "..", "data", "ssbu");

export function loadData(dir = DATA_DIR) {
  const read = (name) => readFileSync(path.join(dir, `${name}.csv`), "utf8");
  return parseData({ fighters: read("fighters"), moves: read("moves"), oos: read("oos"), schedule: read("schedule") });
}
