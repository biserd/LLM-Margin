# Invoice balance extraction on a laptop CPU

[Interactive results and methodology](https://llmmargin.com/benchmarks) · December 12, 2026

We tested Qwen2.5 0.5B Instruct and SmolLM2 360M Instruct on the same printed unpaid balances. Each model saw 24 synthetic text cases per pass and two passes per prompt. The 24 cases come from eight sets of amounts shown in three layouts. The dataset, exact prompt, options, request order, timings and every response are in [results.json](./results.json) and [no-example.json](./no-example.json).

| Prompt | Model | Exact / 48 attempts | Median latency | Wall seconds per correct result |
| --- | --- | ---: | ---: | ---: |
| With example | Qwen | 20 | 3.48 s | 10.762 |
| With example | SmolLM2 | 10 | 2.08 s | 10.480 |
| Example removed | Qwen | 30 | 1.97 s | 3.636 |
| Example removed | SmolLM2 | 6 | 1.48 s | 17.136 |

Qwen returned the worked example amount of 20.00 on 18 of the original 48 attempts. No invoice had that answer. The second run was an exploratory follow-up after seeing this behavior. It reused the same inputs. The observed change cannot establish how either model would perform on new invoices.

## Reproduce

Python 3.11 or newer, standard library only. The recorded run used Python 3.12.1 and an Intel Core i5-1135G7 under Windows. Use the CPU-only [llama.cpp b13171 release](https://github.com/ggml-org/llama.cpp/releases/tag/b13171) or build that tag. The Windows CPU ZIP SHA-256 was `5d91f747a77f5418ba825ec7f6b7a51c31fdbada720a51ad6ba3c3982525fbef`. The commands below assume the extracted server and libraries are in a sibling folder called llama. Do not put weights in Git.

From this directory, inspect [models.json](./models.json) for exact revisions and SHA-256 hashes. The upstream weights are [Qwen](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) and [SmolLM2](https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF), both Q4_K_M. They retain their upstream licenses. No weights are bundled.

```powershell
New-Item -ItemType Directory -Path weights
$models = Get-Content -Raw models.json | ConvertFrom-Json
foreach ($m in $models) {
  $uri = "https://huggingface.co/$($m.repo)/resolve/$($m.revision)/$($m.file)"
  curl.exe -fLsS $uri -o "weights/$($m.file)"
  if ($LASTEXITCODE -ne 0) { throw "Download failed" }
}
$cpu = (Get-CimInstance Win32_Processor | Select-Object -First 1).Name
python run.py --server ../llama/llama-server.exe --weights weights --cpu "$cpu" --out local-original.json
python without_example.py --server ../llama/llama-server.exe --weights weights --cpu "$cpu" --out local-followup.json
python verify.py
```

The runner checks each weight hash before starting a loopback-only server. No inference service or API key is needed. Change the server path for your platform. Use an unoccupied local port, default 18433. Each launch has one excluded warm-up. We used concurrency one, four CPU threads, a 1,024-token context, model-specific embedded chat templates, greedy decoding, decimal output grammar and no prompt caching. We reverse model order on pass two and shuffle cases identically for both models in each pass.

`python verify.py` checks the committed data without downloading anything. To validate fresh results, run `python verify.py local-original.json local-followup.json`. A fresh run can have different timings and answers.

The denominator for seconds per correct result is the count of exact, two-decimal balances. The numerator is the sum of all timed HTTP calls including errors in extraction. P95 uses nearest rank. Speed includes prompt processing and loopback response time, excluding model loading. No parallelism, GPU, OCR, visual recognition or production validation was tested. Background CPU load varied substantially across runs. Compare quality on this task only. The site’s $1/hour cost conversion is hypothetical.

The benchmark scripts and synthetic fixtures are released under the [MIT license](./LICENSE).

## Agreement replay, December 19, 2026

Run `python agreement.py` in this directory with Python 3.11+ to verify the recorded trials and reproduce [96 pairs](./agreement.csv) and [summary](./agreement.json) offline. Use `python agreement.py --write` to regenerate both. The script matches by prompt, pass and case. It accepts identical decimal strings and defers other pairs. Only scoring uses the expected balance.

| Prompt | Correct agreements | Incorrect agreements | Disagreements | Mean summed latency |
| --- | ---: | ---: | ---: | ---: |
| Example | 8 | 2 | 38 | 6.667 s |
| Plain | 6 | 2 | 40 | 4.414 s |

All four incorrect agreements came from reordered-7 (101.21 instead of 0.00). These are repeated observations of one invoice. This is a retrospective policy replay of the same 24 cases. Summed durations estimate serial latency, excluding review and orchestration. The CSV contains synthetic data only.
