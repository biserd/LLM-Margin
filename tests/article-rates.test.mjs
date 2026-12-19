import test from "node:test";
import assert from "node:assert/strict";
import { rates, tokenCost, scalingData, writingCost } from "../artifacts/tokencalc/src/lib/article-rates.ts";

test("article examples agree with direct provider snapshots and charts", () => {
  assert.equal(writingCost(rates.sonnet), 0.81);
  assert.equal(scalingData.at(-1)[rates.astra.name], 324000);
  assert.equal(scalingData.at(-1)[rates.sonnet.name], 81000);
  assert.equal(scalingData.at(-1)[rates.terra.name], 40500);
  assert.equal(tokenCost(rates.sonnet, 2000, 500, 1), 0.009);
  assert.equal(tokenCost(rates.sol, 2000, 500, 100000), 900);
  assert.equal(tokenCost(rates.sol, 2000, 500, 110000), 990);
  assert.equal(tokenCost(rates.sol, 2000, 1000, 100000), 1400);
  assert.equal(tokenCost(rates.sonnet, 2000, 500, 20000), 180);
  assert.equal(tokenCost(rates.sol, 2000, 500, 1200), 10.8);
  assert.equal(tokenCost(rates.carbon, 2000, 500, 100000), 1800);
  for (const rate of Object.values(rates)) assert.match(rate.source, /^https:/);
});
