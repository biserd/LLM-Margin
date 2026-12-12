# Free AI bill audit

[Try the local analyzer](https://llmmargin.com/) · [Download the standalone source](https://llmmargin.com/bill-audit.mjs) · [Sample CSV](https://llmmargin.com/sample-bill.csv)

The browser and CLI run the same [MIT-licensed JavaScript file](../artifacts/tokencalc/public/bill-audit.mjs). No npm package, account or provider credentials are needed. Read the file before using it, pin a reviewed copy for CI, and keep billing exports out of Git. Users who need a completely offline environment should use the CLI.

## Quick start

With Node 22+ from the repository root, try the bundled fixture.

```sh
node artifacts/tokencalc/public/bill-audit.mjs analyze artifacts/tokencalc/public/sample-bill.csv
```

If you downloaded bill-audit.mjs separately, place it alongside your local exports.

```sh
node bill-audit.mjs analyze bill.csv --compare previous.csv --budget 1000 --json
node bill-audit.mjs analyze bill.csv --budget 1000 --fail-over-budget
```

Exit status is 0 on success, 1 on an invalid file or option and 2 for a breached budget with the explicit flag. A difference above zero means higher net spend. The comparison uses full file totals without adjusting dates. JSON reports marked as having more pages are rejected for budget checks and comparisons. Match account, currency, tax treatment and date windows first. CSV files cannot indicate missing pages.

## Inputs

Use one UTF-8 file per period, no more than 10 MB and 100,000 records. Decimal amounts use a period. Use plain numbers, including zero and negative credits. Remove subtotal and total rows. Include exactly one charge column per record, in US dollars unless the column explicitly says cents. Rows with missing or ambiguous costs block the audit. Export cost totals rather than sending any API keys or raw conversation data.

| File | Fields |
| --- | --- |
| CSV or flat JSON array | One of cost_usd, usd_cost, total_cost_usd, cost, total_cost, spend, cost_cents. Optional currency must be USD. Cost and spend fields without a unit are treated as dollars. |
| [OpenAI Costs](https://developers.openai.com/api/reference/resources/admin/subresources/organization/subresources/usage/methods/costs) | data buckets with results containing amount.value and amount.currency, optionally grouped by line_item. Supply the full reporting period. |
| [Legacy Claude Cost Report](https://platform.claude.com/docs/en/manage-claude/usage-cost-api) | data buckets with starting_at, ending_at, results, currency and string amount in USD cents. Do not use a differently denominated Analytics export under this schema. |
| [OpenRouter](https://learn.openrouter.ai/courses/first-request/read-the-response) | JSON record or array with nested usage.cost in USD. Strip prompts, completions and keys. |
| [LiteLLM](https://docs.litellm.ai/docs/proxy/cost_tracking) | Flat CSV or JSON records with spend in USD. |
| vLLM or Ollama | For benchmark-only files, use the separate [capacity calculator](https://llmmargin.com/#self-host). Throughput alone cannot establish a bill. |

Optional flat columns include model, model_name or line_item, date or timestamp, status or status_code, request_id or generation_id, input_tokens and output_tokens. ISO dates use the written calendar day, Unix times use UTC. Grouping uses the supplied model labels. Multi-provider users should distinguish same-named models in the export. A missing label is grouped under Unattributed.

## Interpretation

- The illustrative fixture has $1,280 in nonnegative charges, $40 in credits and $1,240 net. $80 appears on an explicitly timed-out row and $20 appears on a later row with a repeated ID. Neither amount is removed.
- Status checks look for explicit failure, timeout, error or HTTP 4xx/5xx values. Repeated IDs can reflect split charges. Check the source before requesting a credit. A row can have both flags.
- Negative amounts count toward credits only. Daily, token, model and status breakdowns are computed on nonnegative rows. Missing fields limit coverage. The 20% scenario uses the largest charge group and is hypothetical. Totals are analytical estimates in JavaScript floating point. Reconcile rounding with the provider invoice.
- A saved JSON report contains aggregate labels, dates and spend. Model names may be proprietary. Review the output before sharing. Clear the report to remove it from the view. A separate opt-in sends only email, declared spending band, selected goal, sample/file source and consent.
- The hosted site has page and action analytics. The analyzer does not upload the bill or report. Offline CLI operation does not make network calls.

## Verify

Run `node --test tests/bill-audit.test.mjs`. The browser regression test is `node artifacts/tokencalc/scripts/audit-smoke.mjs` with a built local test Worker on localhost:8788. The production mode uses read-only checks and blocks POSTs.

The acquisition metric for the first 30 complete days is real-file audit sessions divided by homepage sessions. Split `bill_audit_completed` by entry_point file vs sample and track subsequent comparisons, report downloads and opt-in requests. Production D1 counts are distinct normalized addresses, separate from the paid pilot. Count payment only after an actual transaction. No conversion increase has been observed yet.
