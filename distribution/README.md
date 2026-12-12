# LLM Margin · check your AI bill

Start with synthetic data. The example has $1,280 in charges, $40 in credits and $1,240 net. Check the $80 timeout and the $20 repeated ID before drawing conclusions. Flags can overlap.

## Run the CLI

Node 22 or later. Download the pinned release once. After installation all bill processing runs offline.

```sh
npx --yes --package=https://github.com/biserd/LLM-Margin/releases/download/bill-audit-v1.0.0/llm-margin-1.0.0.tgz llm-margin --sample
```

For a persistent installation, download the tarball and check its digest against SHA256SUMS from the [release](https://github.com/biserd/LLM-Margin/releases/tag/bill-audit-v1.0.0).

```sh
npm install --global ./llm-margin-1.0.0.tgz
llm-margin analyze current.csv --compare previous.csv --budget 1000 --json
llm-margin analyze current.csv --budget 1000 --fail-over-budget
```

Each file should represent the same account and reporting interval length. Use one USD charge per row with a cost_usd field. Add model, request_id, status, date, input_tokens and output_tokens for more checks. Negative amounts are credits. Export complete periods without subtotals. The CLI returns 1 for invalid input and 2 for an overrun when enforcement is enabled. Reports contain model labels, dates and spend. Keep them private. [Supported formats](https://github.com/biserd/LLM-Margin/blob/main/docs/bill-audit.md).

## Use the GitHub Action

Use a trusted private workflow where a previous step creates a sanitized file inside the workspace. Never commit customer exports. The action discloses only pass or fail in logs and sets the over_budget output. Pin a reviewed commit when using real data.

```yaml
- name: Check AI spend
  uses: biserd/LLM-Margin@bill-audit-v1.0.0
  with:
    bill: reports/costs.csv
    budget: '1000'
```

## Use n8n

[Download the workflow JSON](https://github.com/biserd/LLM-Margin/releases/download/bill-audit-v1.0.0/n8n-bill-audit.json). Choose Import from File in n8n. Execute the manual trigger and inspect the true output of Over budget. The example exceeds its $1,200 limit by $40. In Set charges and budget, replace charges with an array of sanitized records and budget with a number. To automate it, replace the manual input with your own scheduled source that emits one object containing both fields. Connect an alert of your choice to the true branch.

This template runs in your n8n environment. It has no credentials or outgoing connections. Review execution retention before using real data. It requires the Code node and the built-in Buffer global. Use the standalone CLI if you cannot run code in your installation.

## Verify from source

Run `node distribution/build.mjs` then `node --test tests/bill-audit.test.mjs tests/distribution.test.mjs`. Run `npm pack` inside .seo-work/bill-package to build the tarball.

The analyzer, sample, workflow and budget action are MIT licensed. See the notice in bill-audit.mjs. [Run the browser audit](https://llmmargin.com/) or [inspect the benchmark results](https://llmmargin.com/benchmarks).
