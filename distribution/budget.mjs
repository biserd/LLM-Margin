import { realpathSync, readFileSync, appendFileSync, statSync } from "node:fs";
import { join, isAbsolute, relative, sep } from "node:path";
import { analyze, MAX_BYTES } from "../artifacts/tokencalc/public/bill-audit.mjs";

try {
  const dir = realpathSync(process.env.GITHUB_WORKSPACE);
  const bill = process.env.INPUT_BILL;
  const limit = process.env.INPUT_BUDGET?.trim();
  if (!bill || isAbsolute(bill) || !/^\d+(?:\.\d+)?$/.test(limit)) throw Error();
  const path = realpathSync(join(dir, bill));
  const rel = relative(dir, path);
  if (rel === ".." || rel.startsWith(".." + sep) || isAbsolute(rel)) throw Error();
  const info = statSync(path);
  if (!info.isFile() || info.size > MAX_BYTES) throw Error();
  const report = analyze(readFileSync(path,"utf8"), {budget:Number(limit)});
  const over = report.budgetDifferenceUSD > 0;
  appendFileSync(process.env.GITHUB_OUTPUT, "over_budget=" + over + "\n");
  console.log(over ? "AI bill exceeds the budget." : "AI bill is within budget.");
  if (over) process.exitCode = 2;
} catch {
  console.error("Unable to check the budget. Supply a complete supported USD export in the workspace and a valid limit.");
  process.exitCode = 1;
}
