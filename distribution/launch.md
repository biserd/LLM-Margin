## What is in a $1,240 AI bill?

Run this synthetic bill through the MIT analyzer. You should see $1,280 in charges and $40 in credits. Find the $80 timed-out row and $20 tied to a repeated request ID. Both stay in the total until verified.

```sh
npx --yes --package=https://github.com/biserd/LLM-Margin/releases/download/bill-audit-v1.0.0/llm-margin-1.0.0.tgz llm-margin --sample
```

Requires Node 22+. For a fully offline audit download bill-audit.mjs below and run `node bill-audit.mjs analyze bill.csv`. Verify checksums with SHA256SUMS before using real data.

- [Run the free audit in your browser](https://llmmargin.com/). Compare two USD exports locally. Request a second opinion without sending your bill.
- [Add a budget check or import the n8n example](https://github.com/biserd/LLM-Margin/blob/bill-audit-v1.0.0/distribution/README.md). The n8n template has a manual trigger and contains synthetic records. Review your instance’s execution history settings.
- [Reproduce our CPU experiment](https://github.com/biserd/LLM-Margin/tree/bill-audit-v1.0.0/benchmarks/invoice-v1). Removing a worked example changed Qwen2.5 0.5B from 20 to 30 exact matches out of 48 attempts. SmolLM2 went from 10 to 6. Each test used 24 synthetic invoice texts twice. These tests measure printed balances, without OCR or real customer files.

If a format is missing, please open a GitHub issue with a synthetic header and an invented row. Keep billing data, prompts, credentials and customer names out of public issues.
