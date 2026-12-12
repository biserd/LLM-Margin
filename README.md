# LLM Margin

[Install the CLI, run a GitHub budget check or import the n8n workflow](distribution/README.md) · [Download the release](https://github.com/biserd/LLM-Margin/releases/tag/bill-audit-v1.0.0)

Try a synthetic $1,240 bill with Node 22 or later.

```sh
npx --yes --package=https://github.com/biserd/LLM-Margin/releases/download/bill-audit-v1.0.0/llm-margin-1.0.0.tgz llm-margin --sample
```

[Run a free AI bill audit](https://llmmargin.com/) or [download the MIT CLI](https://llmmargin.com/bill-audit.mjs). Analyze a CSV or JSON export locally, compare periods, test a budget and review possible repeated or failed charges. [Supported formats, privacy and commands](docs/bill-audit.md).

[Read the Qwen and SmolLM2 invoice benchmarks](https://llmmargin.com/benchmarks) or [reproduce both tests](benchmarks/invoice-v1/README.md) with pinned model revisions, checksums, prompts, per-request answers and timings.

[Should you self-host your LLM?](https://llmmargin.com/#self-host) Get a monthly estimate from your input and output token volumes, API rates and a real inference benchmark. See the cost of idle GPUs and requests that still need the API.

## Run the calculator offline

[Download inference-cost.mjs](https://llmmargin.com/inference-cost.mjs) and inspect the source. This standalone module is MIT licensed. It requires Node 22+ and has no dependencies or network calls.

```sh
node inference-cost.mjs --example > scenario.json
# Replace the sample numbers with your rates and workload.
node inference-cost.mjs < scenario.json
# Optionally override throughput with a local benchmark.
node inference-cost.mjs result.json < scenario.json
```

In PowerShell, pipe `Get-Content -Raw scenario.json` to `node inference-cost.mjs result.json`. A result file is optional. Keep benchmark files out of source control. They can contain model responses.

- `inputM` and `outputM` are millions of tokens per month. Use your bill for one workload.
- `inputRate` and `outputRate` are effective USD per million, including discounts and caching.
- `hourly` covers the whole deployment for 730 hours. Include the hourly equivalent of hardware depreciation and power if you own the GPUs. Put fixed monthly support and infrastructure in `overhead`.
- `tps` is aggregate output tokens per second at your prompt lengths, concurrency and latency target. `reserve` is the percent of that capacity set aside for spikes.
- [vLLM bench serve](https://docs.vllm.ai/en/latest/cli/bench/serve/) with `--save-result` provides output throughput. The calculator requires a completed run with zero failures. A final [Ollama](https://docs.ollama.com/api/generate) JSON response estimates throughput from one request including prompt and loading time.

## Detect a cost regression in CI

Save the module locally and pin the reviewed file in your own project. Import the same functions used in the browser. For example, make a benchmark fail review if API overflow erases a planned $250 monthly saving.

```js
import { readFileSync } from "node:fs";
import { calculate, benchmark } from "./inference-cost.mjs";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const { tps } = benchmark(read("result.json"));
const estimate = calculate({ ...read("scenario.json"), tps });
console.log(JSON.stringify(estimate));
if (estimate.savings < 250) process.exitCode = 1;
```

## Why capacity changes the answer

For the example workload the API costs $1,500 per month and the fixed GPU deployment costs $1,062.50. The result depends on measured output speed.

| Output tokens per second | Monthly GPU output capacity | API overflow cost | Cheaper option |
| --- | ---: | ---: | --- |
| 80 | 168.192M | $0 | Self-host by $437.50 |
| 50 | 105.120M | $238.56 | Hybrid by $198.94 |
| 10 | 21.024M | $1,247.71 | API by $810.21 |

These are illustrative scenarios. Break-even scales volume at a constant input/output ratio. The model assumes steady traffic and an API fallback for excess requests. Check model quality, licensing, data restrictions, failover and actual latency separately.

[Compare hosted model rates](https://llmmargin.com/llm-pricing) · [Review the team pilot](https://llmmargin.com/#pilot) · [Price a client project](https://llmmargin.com/ai-service-pricing-calculator)
