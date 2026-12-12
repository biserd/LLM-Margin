import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { analyze, compare } from "../artifacts/tokencalc/public/bill-audit.mjs";
const file = name=>fileURLToPath(new URL("../artifacts/tokencalc/public/"+name,import.meta.url));
const sample=readFileSync(file("sample-bill.csv"),"utf8");
const json=obj=>analyze(JSON.stringify(obj));
test("CSV reconciles credits, repeated IDs and failure flags without deducting them",()=>{
  const r=analyze(sample,{budget:1100});
  assert.deepEqual([r.rows,r.netUSD,r.chargesUSD,r.creditsUSD,r.budgetDifferenceUSD],[8,1240,1280,40,140]);
  assert.deepEqual([r.failedUSD,r.repeatedIdUSD,r.byDay.length,r.byModel[0].usd],[80,20,4,750]);
  assert.equal(r.coverage.statusRows,7);
  assert.equal(JSON.stringify(r).includes("sample-f"),false);
  assert.deepEqual(compare(r,analyze("cost\n1000")),{previousUSD:1000,changeUSD:240,percent:24});
});
test("OpenAI costs bucket, legacy Claude cents, OpenRouter usage and LiteLLM",()=>{
  const o=json({has_more:true,data:[{start_time:1735689600,results:[{amount:{currency:"usd",value:1.2},line_item:"batch"}]}]});
  assert.equal(o.netUSD,1.2);
  assert.equal(o.byDay[0].date,"2025-01-01");assert.ok(o.partial);
  const c=json({data:[{starting_at:"2026-11-03T00:00:00Z",ending_at:"2026-11-04T00:00:00Z",results:[{amount:"123.78912",currency:"USD",model:"m"}]}]});
  assert.equal(c.netUSD,1.2378912);
  const or=json({model:"example",usage:{prompt_tokens:47,completion_tokens:2,cost:.001}});
  assert.equal(or.netUSD,.001);assert.equal(or.inputTokens,47);
  assert.equal(json([{model:"example",spend:.35,prompt:"private"}]).netUSD,.35);
  assert.equal(compare(c,json([{cost:0}])).percent,null);
});
test("partial exports cannot pass budget gates or distort period comparisons",()=>{
  const text=JSON.stringify({has_more:true,data:[{cost:7}]});
  const full=json([{cost:4,request_id:521},{cost:2,request_id:521}]);
  assert.equal(full.repeatedIdUSD,2);
  assert.throws(()=>analyze(text,{budget:10}),/complete export/);
  assert.throws(()=>compare(analyze(text),full),/complete exports/);
  assert.throws(()=>compare(full,analyze(text)),/complete exports/);
});
test("quotes and embedded commas, USD signs, multibyte BOM, microcharges",()=>{
  const r=analyze('\ufeffModel,Cost (USD),prompt\r\n"A, B","$1,280.50","two\nlines"\r\nA,1e-6,private');
  assert.equal(r.byModel[0].name,"A, B");assert.equal(r.netUSD,1280.500001);
  assert.ok(!JSON.stringify(r).includes("private"));
  assert.equal(analyze("cost_usd\n-2").netUSD,-2);
  assert.equal(analyze("cost_usd\n0").byModel[0].share,0);
});
test("refuse invalid or ambiguous charges rather than silently dropping rows",()=>{
  for (const bill of ["", "[]", "cost,currency\n10,CAD","cost\n1\ninvalid","model\na","cost\n1,2",
    'cost\n"0.5','cost,Cost\n4,4','cost,total_cost\n2,2','cost\nNaN','cost\n.2.3','cost\n100EUR',
    '[{"usage":{"completion_tokens":45}}]', '{"data":[{"results":[{"amount":"250"}]}]}']) {
    assert.throws(()=>analyze(bill));
  }
  assert.throws(()=>analyze(" ".repeat(10000001)));
});
test("local CLI JSON, comparison and budget exit codes",()=>{
  const run=(args)=>spawnSync(process.execPath,[file("bill-audit.mjs"),"analyze",file("sample-bill.csv"),...args],{encoding:"utf8"});
  const r=run(["--budget","1000","--fail-over-budget","--json","--compare",file("sample-bill.csv")]);
  assert.equal(r.status,2);
  assert.equal(JSON.parse(r.stdout).comparison.changeUSD,0);
  assert.equal(run(["--budget","1240","--fail-over-budget"]).status,0);
  assert.equal(run(["--unknown"]).status,1);
});
