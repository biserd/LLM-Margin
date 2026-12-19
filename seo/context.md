# LLM Margin

The primary offer on the homepage is a free local AI bill audit. The open-source analyzer, optional free follow-up and the separate $99 proposed team pilot have distinct purposes. No report is submitted. Refer to the measured results at /benchmarks only with their CPU, task, prompt and precision limitations. There is no GPU speed test on that page.

- Production origin is defined by `vars.APP_BASE_URL` in `wrangler.jsonc`.
- Since December 12, 2026, the homepage helps AI product teams compare API tokens with self-hosted inference at measured throughput. Verify the example, overflow costs, free MIT calculator and vLLM/Ollama support in `artifacts/tokencalc/src/lib/inference.ts` and on [the homepage](https://llmmargin.com/). Team pilot requests with a declared monthly spend of at least $1,000 are the initial lead signal. The proposed $99 monthly review is an invitation test. No monitoring subscription is available to buy.
- AI freelancers and small agencies can calculate the cost, margin, setup fee, and retainer of a client project. Verify claims in `artifacts/tokencalc/src/pages/QuoteBuilder.tsx` and on [the live calculator](https://llmmargin.com/ai-service-pricing-calculator).
- Paid proposal export is a separate one-time purchase. Verify the current price and terms against `artifacts/tokencalc/src/pages/Pricing.tsx` and [live pricing](https://llmmargin.com/pricing) before changing any marketing claims.
- React pages live in `artifacts/tokencalc/src/pages`. Follow `App.tsx`, `scripts/seo-routes.mjs`, `scripts/build-seo-files.mjs`, and the existing prerender pipeline for discoverable pages. Model comparison data lives in `src/lib/comparePairs.ts`.
- Competitors are query-specific. Confirm their relevance in the actual SERP before writing a comparison.

## Acquisition update, December 19, 2026

The homepage sample runs locally, lets the reader test two hypothetical credits and offers an optional review. A visitor can also select their own export directly. See artifacts/tokencalc/src/components/BillAudit.tsx and src/lib/audit-ui.ts in the same package. A confirmed GA4 follow-up is an accepted submission. The backend deduplicates emails, so use aggregate D1 request counts to measure new contacts. Never infer revenue or unique leads from GA4.

The invoice agreement replay uses existing runs with 24 synthetic invoices. Reproduce the 96 paired rows via benchmarks/invoice-v1/agreement.py. These are repeated cases. The December API examples use dated rate assumptions in artifacts/tokencalc/src/lib/article-rates.ts. They are separate from measured CPU results and the live calculator price feed.
