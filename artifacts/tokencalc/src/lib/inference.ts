/*!
 * LLM Margin inference cost calculator • https://llmmargin.com/
 * MIT License
 * Copyright (c) 2026 LLM Margin
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

// Monthly tokens in millions, USD per million, USD per hour for the entire
// deployment, fixed monthly overhead in USD and aggregate OUTPUT tokens/s.
// Re-measure throughput if concurrency, prompt mix, model or hardware changes.
export const example = {
  inputM: 500, outputM: 125, inputRate: 1.5, outputRate: 6,
  hourly: 1.25, overhead: 150, tps: 80, reserve: 20
};
export type Scenario = typeof example;

export function calculate(s: Scenario) {
  for (const key of Object.keys(example) as (keyof Scenario)[]) {
    if (!Number.isFinite(s[key]) || s[key] < 0 || s[key] > 1e9)
      throw new Error("Enter a number between 0 and 1 billion in each field.");
  }
  if (s.reserve >= 100 || s.outputM < 0.000001 || s.tps < 0.000001)
    throw new Error("Use positive output volume and speed, with less than 100% reserved.");
  const hours = 730;
  const api = s.inputM * s.inputRate + s.outputM * s.outputRate;
  const fixed = s.hourly * hours + s.overhead;
  const outputCapacityM = hours * 3600 * s.tps * (1 - s.reserve / 100) / 1e6;
  const served = Math.min(1, outputCapacityM / s.outputM);
  // Excess requests fall back to the API at the same token mix and rates.
  const spill = api * (1 - served);
  const total = fixed + spill;
  const savings = api * served - fixed;
  const breakEvenM = api > 0 ? (s.inputM + s.outputM) * fixed / api : null;
  const feasible = api * outputCapacityM > fixed * s.outputM;
  return { api, fixed, outputCapacityM, served, spill, total, savings, breakEvenM, feasible };
}

export function benchmark(data: Record<string, unknown>) {
  const positive = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;
  if (positive(data.output_throughput) && positive(data.completed) && data.failed === 0)
    return { tps: data.output_throughput, source: "vLLM" };
  if (data.done === true && !data.error && positive(data.eval_count) && positive(data.total_duration))
    return { tps: data.eval_count * 1e9 / data.total_duration, source: "Ollama" };
  throw new Error("Use a vLLM run with zero failures or a complete Ollama response.");
}
