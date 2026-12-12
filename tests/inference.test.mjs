// Exercise the distributable itself, after pnpm build.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { calculate, benchmark, example } from "../artifacts/tokencalc/dist/public/inference-cost.mjs";

test("a GPU must pay for itself before it runs out of capacity", () => {
  const x = calculate(example);
  assert.equal(x.api, 1500);
  assert.equal(x.total, 1062.5);
  assert.equal(x.savings, 437.5);
  assert.equal(x.outputCapacityM, 168.192);
  assert.equal(x.feasible, true);
  assert.equal(x.breakEvenM.toFixed(3), "442.708");
  const slow = calculate({...example,tps:10});
  assert.ok(slow.spill > 1200);
  assert.equal(slow.feasible,false);
  assert.ok(slow.savings < 0);
});
test("burst cost caps savings even as demand grows", () => {
  const high = calculate({...example,inputM:1000,outputM:250});
  const higher = calculate({...example,inputM:2000,outputM:500});
  assert.ok(high.spill > 0 && high.savings > 0);
  assert.equal(high.savings,higher.savings);
  assert.equal(high.breakEvenM,higher.breakEvenM);
  const free = calculate({...example,inputRate:0,outputRate:0});
  assert.equal(free.breakEvenM,null);
  assert.equal(free.feasible,false);
  assert.equal(calculate({...example,hourly:0,overhead:0}).breakEvenM,0);
  assert.equal(calculate({...example,reserve:0}).outputCapacityM,210.24);
});
test("reject missing, negative, zero or invalid values", () => {
  for (const invalid of [{outputM:0},{tps:0},{inputM:NaN},{reserve:100},{hourly:-1},{inputRate:"1"},{overhead:Infinity}]) {
    assert.throws(()=>calculate({...example,...invalid}));
  }
});
test("vLLM output rate and single-request Ollama end-to-end rate", () => {
  const v = {output_throughput:95,total_token_throughput:500,completed:5,failed:0};
  assert.deepEqual(benchmark(v),{source:"vLLM",tps:95});
  assert.throws(()=>benchmark({...v,failed:1}));
  assert.throws(()=>benchmark({done:false,eval_count:5,total_duration:1}));
  assert.deepEqual(benchmark({done:true,eval_count:50,total_duration:2e9,eval_duration:1e9}),{source:"Ollama",tps:25});
});
test("Node CLI matches the calculator and fails on incomplete JSON", () => {
  const file = fileURLToPath(new URL("../artifacts/tokencalc/dist/public/inference-cost.mjs",import.meta.url));
  const run = (input,...args) => spawnSync(process.execPath,[file,...args],{encoding:"utf8",input});
  const sample = run("","--example");
  assert.deepEqual(JSON.parse(sample.stdout),example);
  assert.deepEqual(JSON.parse(run(sample.stdout).stdout),calculate(example));
  assert.equal(run("{}").status,1);
});
