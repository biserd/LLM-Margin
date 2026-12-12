import { useEffect } from "react";
import { BillAudit } from "@/components/BillAudit";
import { example, type Scenario } from "@/lib/inference";
import { mountCalculator } from "@/lib/inference-ui";

const field = "mt-1.5 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base font-medium text-slate-950 tabular-nums focus:outline-2 focus:outline-blue-600";
function Amount({ name, label }: { name: keyof Scenario; label: string }) {
  return <label className="min-w-0 text-sm font-medium text-slate-700">
    {label}
    <input className={field} type="number" id={name} required step="any"
      min={name === "outputM" || name === "tps" ? 0.000001 : 0}
      max={name === "reserve" ? 99.999999 : 1e9}
      inputMode="decimal" defaultValue={example[name]} />
  </label>;
}

export default function InferenceHome() {
  // Client-side navigation uses React. Direct visits use the small static home entry.
  useEffect(() => mountCalculator(), []);
  return <>
    <title>Free AI Bill Audit &amp; LLM Cost Calculator | LLM Margin</title>
    <meta name="description" content="Audit AI spending locally from CSV or JSON. Find costly models, failures and repeated IDs. Compare API costs with self-hosted GPUs. Free, no signup." />
    <link rel="canonical" href="https://llmmargin.com/" />
    <meta property="og:title" content="Where does your AI budget go?" />
    <meta property="og:description" content="Run a free, private AI bill audit and compare the cost of API usage with self-hosting." />
    <meta property="og:url" content="https://llmmargin.com/" />
    <div className="bg-gradient-to-b from-blue-50 via-white to-slate-50 text-slate-950">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-9 md:pt-14 pb-14">
        <BillAudit />
        <header className="max-w-4xl scroll-mt-20" id="self-host">
          <p className="text-xs tracking-[.16em] uppercase font-bold text-blue-700">LLM cost calculator · Free &amp; open source</p>
          <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-balance">Should you <span className="whitespace-nowrap">self-host</span> your LLM?</h2>
          <p className="mt-4 text-lg text-slate-700 max-w-3xl">Compare your API bill with running an open model on your own GPUs. See when the switch pays off and how much traffic your hardware can handle.</p>
        </header>

        <noscript data-markdown-exclude="">Enable JavaScript to change the example or download the local calculator below.</noscript>
        <a href="#comparison" data-markdown-exclude="" className="lg:hidden mt-5 flex items-center justify-between gap-3 rounded-xl bg-[#091831] p-4 text-sm text-white">
          <span><span className="block text-xs text-blue-200" id="mobile-mode">Example estimate</span>
          <strong id="mobile-estimate" className="block mt-1 text-lg leading-tight text-emerald-300"></strong></span>
          <span className="shrink-0 underline underline-offset-4">Details ↓</span>
        </a>
        <div id="calculator" className="mt-7 grid lg:grid-cols-2 gap-5 scroll-mt-20 items-start">
          <section className="rounded-2xl border border-slate-200 shadow-sm bg-white p-5 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold tracking-tight">Your workload</h2>
              <button type="button" id="reset-estimate" className="py-1 text-sm font-medium text-blue-700 underline underline-offset-4">Reset example</button>
            </div>
            <p id="assumption" className="text-sm text-slate-600 mt-1">Illustrative values in USD. Replace them with your own.</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 mt-5" data-markdown-exclude="">
              <Amount name="inputM" label="Input M tokens / mo" />
              <Amount name="outputM" label="Output M tokens / mo" />
              <Amount name="inputRate" label="API $ / 1M input" />
              <Amount name="outputRate" label="API $ / 1M output" />
            </div>
            <p className="mt-3 text-sm text-slate-600">M = million tokens. <a className="text-blue-700 underline" href="/llm-pricing">Look up model rates</a></p>
            <h3 className="border-t mt-5 pt-5 font-semibold">GPU deployment</h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 mt-3" data-markdown-exclude="">
              <Amount name="hourly" label="All GPUs $ / hour" />
              <Amount name="overhead" label="Other costs $ / mo" />
              <Amount name="tps" label="Output tokens / sec" />
              <Amount name="reserve" label="Reserve capacity %" />
            </div>
            <details className="text-sm mt-4">
              <summary className="text-blue-700 font-medium cursor-pointer py-1">Import a vLLM or Ollama benchmark</summary>
              <p className="text-slate-600 mt-2">Choose a vLLM bench serve result or a final Ollama JSON response. Only the speed changes. The file stays in this tab. Limit 10 MB.</p>
              <label className="block font-medium mt-3">Benchmark JSON
                <input type="file" id="benchmark" accept=".json,application/json" className="block w-full mt-2 text-sm file:mr-2 file:bg-blue-100 file:rounded-lg file:px-3 file:py-2 file:text-blue-800" />
              </label>
            </details>
            <p role="status" id="benchmark-status" className="text-sm text-slate-700 mt-1"></p>
          </section>
          <section id="comparison" className="scroll-mt-20 rounded-2xl bg-[#091831] text-white p-5 sm:p-7 shadow-lg">
            <h2 className="uppercase text-xs font-semibold tracking-[.16em] text-blue-200">Monthly cost comparison</h2>
            <div role="status" aria-atomic="true">
              <p id="verdict" className="text-3xl sm:text-4xl font-semibold tracking-tight mt-4 text-emerald-300"></p>
              <p id="advice" className="mt-2 text-sm text-slate-200"></p>
            </div>
            <div id="numbers" data-markdown-exclude="">
              {["API only", "GPUs + API overflow"].map((title,i) => <div className="mt-5" key={title}>
                <div className="flex justify-between items-center flex-wrap gap-2 text-sm"><span>{title}</span><strong className="text-lg font-medium tabular-nums" id={"cost"+i} /></div>
                <div aria-hidden="true" className="mt-2 rounded-full h-3 bg-slate-700 overflow-hidden flex">
                  <div className={i ? "bg-emerald-300" : "bg-blue-400"} id={"bar"+i} />
                  {i === 1 && <div className="bg-blue-400" id="overflow-bar" />}
                </div>
              </div>)}
              <p className="mt-3 text-sm text-slate-300" id="breakdown" />
              <dl className="border-t border-slate-600 mt-5 pt-5 grid gap-4">
                <div><dt className="text-sm text-blue-200">Break-even at this token mix</dt><dd className="mt-1 font-semibold text-xl" id="threshold" /></div>
                <div><dt className="text-sm text-blue-200">GPU capacity after reserve</dt><dd className="mt-1 font-semibold text-xl" id="capacity" /></div>
              </dl>
              <div className="mt-5 flex flex-wrap gap-3 items-center text-sm">
                <button type="button" id="copy-report" className="px-4 py-3 rounded-lg bg-white text-slate-950 font-semibold hover:bg-blue-100">Copy Markdown report</button>
                <a href="#pilot" className="p-2 font-medium text-blue-100 underline underline-offset-4">Explore the pilot</a>
              </div>
              <p id="copy-status" className="text-sm mt-2" role="status" />
              <textarea id="report" aria-label="Cost report to copy" readOnly hidden className="w-full h-28 text-sm text-slate-950 bg-white p-2"/>
            </div>
          </section>
        </div>
        <section className="mt-6 rounded-2xl bg-blue-50 border border-blue-200 p-5 sm:p-7 scroll-mt-20 grid md:grid-cols-2 gap-6" id="pilot">
          <div>
            <p className="font-semibold text-blue-700 text-xs uppercase tracking-widest">Team pilot · Proposed $99 / month</p>
            <h2 className="text-2xl font-bold mt-3 tracking-tight">Know when the math flips.</h2>
            <p className="text-slate-700 mt-3">We’re recruiting teams for a weekly review of one production workload. The pilot would flag when a change in token usage, API rates or GPU speed makes a switch worth testing.</p>
            <p className="text-slate-700 mt-3 text-sm">Request an invitation. No payment, subscription or automatic enrollment.</p>
          </div>
          <div>
            <form id="pilot-form" method="post" action="/api/inference-pilot" data-markdown-exclude="">
              <label className="block font-medium text-sm">Work email
                <input type="email" autoComplete="email" id="pilot-email" maxLength={254} className={field} required placeholder="you@company.com" />
              </label>
              <label className="block font-medium text-sm mt-3">Current monthly inference spend
                <select id="pilot-spend" defaultValue="" className={field} required>
                  <option disabled value="">Choose a range</option>
                  <option value="below-1k">Under $1,000</option>
                  <option value="1k-5k">$1,000 to $4,999</option>
                  <option value="5k-20k">$5,000 to $19,999</option>
                  <option value="20k-plus">$20,000 or more</option>
                </select>
              </label>
              <p className="text-sm mt-3 text-slate-700">By requesting an invite you agree to email about this pilot. Your calculations and files stay local. <a href="/privacy" className="text-blue-700 underline">Privacy</a></p>
              <button type="submit" className="mt-4 w-full rounded-lg bg-blue-700 text-white py-3 font-semibold hover:bg-blue-800 disabled:opacity-70">Request pilot invite</button>
            </form>
            <p role="status" id="pilot-status" tabIndex={-1} className="mt-2 font-medium text-blue-900" />
          </div>
        </section>

        <section className="mt-10 grid md:grid-cols-2 gap-8 leading-relaxed">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">How the break-even works</h2>
            <p className="mt-3 text-slate-700">In the example, 500M input tokens at $1.50 per million and 125M output tokens at $6 cost $1,500. At $1.25/hour for 730 hours plus $150 in support and infrastructure, the GPU setup costs $1,062.50. At the same 4:1 mix, it breaks even around 443M total tokens.</p>
            <p className="mt-3 text-slate-700">We reserve 20% of capacity in the example and route any excess to the API at the same mix. Workload spikes can raise that bill. Use effective rates after caching and discounts. Check quality, model license, memory, latency and fallback permissions before switching.</p>
          </div>
          <div id="open-source" className="scroll-mt-20">
            <h2 className="text-xl font-semibold tracking-tight">Run the math in your own repo</h2>
            <p className="mt-3 text-slate-700">Download the same calculator under the MIT license. Use Node 22+ to create a scenario, edit the JSON, then rerun it after each benchmark. No account or dependencies.</p>
            <a href="/inference-cost.mjs" id="download-cli" download className="inline-block mt-3 font-semibold text-blue-700 underline underline-offset-4">Download inference-cost.mjs</a>
            <pre className="mt-3 rounded-xl bg-slate-900 text-white p-4 text-sm whitespace-pre-wrap break-all">node inference-cost.mjs --example &gt; scenario.json{"\n"}node inference-cost.mjs &lt; scenario.json</pre>
            <p className="mt-3 text-sm text-slate-700">For <a className="text-blue-700 underline" href="https://docs.vllm.ai/en/latest/cli/bench/serve/">vLLM</a>, save a successful run with <code>--save-result</code> and use aggregate output throughput at your target concurrency. For <a className="text-blue-700 underline" href="https://docs.ollama.com/api/generate">Ollama</a>, we divide output tokens by total request time. A single request is a rough estimate. Benchmark with your actual prompt mix.</p>
          </div>
        </section>
        <p className="mt-10 pt-6 border-t">Pricing client work? <a className="text-blue-700 underline font-medium" href="/ai-service-pricing-calculator">Build an AI service quote</a> or <a className="text-blue-700 underline font-medium" href="/margin-calculator">check your gross margin</a>.</p>
      </div>
    </div>
  </>;
}
