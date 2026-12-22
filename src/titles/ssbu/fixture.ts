// Read the real data from disk for the tests
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseData } from "./data.ts";

const dir = path.resolve(import.meta.dirname, "../../../data/ssbu");
const read = (name: string) => readFileSync(path.join(dir, `${name}.csv`), "utf8");

export const data = parseData({ fighters: read("fighters"), moves: read("moves"), oos: read("oos"), schedule: read("schedule") });
