// Shows how the answer to a disputed question comes out, with the rows of data behind it (README「意見と異論」):
//   node scripts/show-question.mjs ssbu/{自キャラ}/{相手}/{技}[/{反撃},{反撃}]
// Without counterattacks it lists every one of the 自キャラ. The whole answer of the form, names included, works too
import { readFileSync } from "node:fs";
import path from "node:path";
import { explain } from "../src/titles/ssbu/explain.ts";
import { questionWithOptions } from "../src/titles/ssbu/question.ts";
import { DATA_DIR, loadData } from "./lib/data.mjs";

const [, defender, attacker, move, picked] = /ssbu\/([\w-]+)\/([\w-]+)\/([\w-]+)(?:\/([\w,-]+))?/.exec(process.argv.slice(2).join(" ")) ?? [];
if (!move) {
  console.error("usage: node scripts/show-question.mjs ssbu/{自キャラ}/{相手}/{技}[/{反撃},{反撃}]");
  process.exit(1);
}

const data = loadData();
const oos = data.oos.get(defender) ?? [];
const ids = picked ? picked.split(",") : oos.map((o) => o.id);
const q = questionWithOptions(data, attacker, move, defender, ids);
const e = explain(data, q, []);

console.log(`${q.attacker.name} ${q.move.name} × ${q.defender.name}
  ガード硬直 ${e.shieldstun}F（${[e.damageLabel, ...e.damageNotes].join("、")}）
  硬直差 ${e.advantage}F = ${e.advantageFormula}
  ${e.headline}`);
for (const r of e.rows) console.log(`  ${r.punishes ? "反撃確定" : "非確定　"} ${r.name} ${r.frames}F / 境目 ${r.limit}F（${r.detail}）`);
for (const id of ids.filter((id) => !q.options.some((o) => o.id === id))) console.log(`  今のデータにない反撃: ${id}`);

const rows = (file, fighter, wanted) => {
  const [head, ...lines] = readFileSync(path.join(DATA_DIR, file), "utf8").trimEnd().split(/\r?\n/);
  console.log(`\ndata/ssbu/${file}\n  ${head}`);
  for (const line of lines) if (line.startsWith(`${fighter},`) && wanted.includes(line.split(",")[1])) console.log(`  ${line}`);
};
rows("moves.csv", attacker, [move]);
rows("oos.csv", defender, ids);
