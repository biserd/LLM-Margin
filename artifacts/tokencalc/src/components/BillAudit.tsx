const link = "underline text-blue-700 underline-offset-4";
const control = "mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-950";
export function BillAudit() {
  return <div id="audit" className="mb-12 scroll-mt-20 border-b border-slate-300 pb-10">
    <header className="grid lg:grid-cols-[1.1fr_1fr] gap-7 lg:gap-12 items-center">
      <div>
        <p className="text-xs tracking-[.16em] uppercase font-bold text-blue-700">Free AI bill audit</p>
        <h1 className="mt-3 text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-balance">Where does your AI budget go?</h1>
        <p className="mt-5 text-lg text-slate-700 max-w-xl">Find your biggest model costs, failed requests and possible duplicate charges. Check your bill in this browser. No signup or API keys.</p>
        <div className="mt-6 flex gap-3 flex-wrap items-center" data-markdown-exclude="">
          <button id="bill-example" type="button" className="rounded-xl bg-blue-700 text-white px-5 py-3.5 font-semibold hover:bg-blue-800 focus-visible:ring-4 focus-visible:ring-blue-400">Try the $1,240 sample bill</button>
          <label className="relative cursor-pointer rounded-xl bg-white text-blue-800 border border-blue-300 px-5 py-3.5 font-semibold hover:bg-blue-50 focus-within:ring-4 focus-within:ring-blue-400">
            Choose my own bill
            <input id="bill-file" type="file" accept=".csv,.json,text/csv,application/json" className="absolute inset-0 opacity-0 w-full cursor-pointer" />
          </label>
        </div>
        <p className="mt-3 text-sm text-slate-600">CSV or JSON · USD · Up to 10 MB · File stays on your device</p>
        <p role="alert" id="bill-error" className="mt-2 text-sm font-semibold text-red-800" />
        <details className="mt-3 text-sm leading-relaxed text-slate-700">
          <summary className="cursor-pointer text-blue-700 font-medium py-1">Which exports can I use?</summary>
          <p className="mt-2">Use one period of OpenAI Costs JSON, legacy Claude Cost Report JSON (cents), or flat USD records such as LiteLLM spend logs. For OpenRouter, use records with usage.cost. Export each charge once and remove subtotals.</p>
          <p className="mt-2">For CSV use <code>cost_usd</code>. Add <code>model</code>, <code>date</code>, <code>status</code> and <code>request_id</code> for more checks. Omit secrets, prompts and customer details. Token counts alone cannot verify billed spend.</p>
          <p className="mt-2"><a href="/sample-bill.csv" download className={link}>Sample CSV</a> · <a href="/bill-audit.mjs" download className={link}>Download the MIT analyzer</a> · <a className={link} href="https://github.com/biserd/LLM-Margin/blob/main/docs/bill-audit.md">CLI and formats</a></p>
        </details>
        <p className="mt-4 text-sm"><a className={link} href="/benchmarks">Open model benchmarks</a> · <a className={link} href="#self-host">API vs GPU calculator</a></p>
      </div>
      <div className="min-w-0 rounded-2xl bg-[#091831] text-white p-5 sm:p-7 shadow-lg" id="bill-summary" data-markdown-exclude="">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-blue-200 font-semibold uppercase tracking-widest">Net AI spend</p><strong id="bill-badge" className="text-xs px-3 py-1 rounded-full text-emerald-200 bg-emerald-900">Illustrative sample</strong></div>
        <p id="bill-total" className="mt-3 text-4xl sm:text-5xl font-semibold tracking-tight tabular-nums break-all">$1,240.00</p>
        <p id="bill-meta" className="text-sm text-slate-300 mt-2">8 rows · $1,280.00 charges · $40.00 credits</p>
        <p className="text-sm font-medium mt-6 text-blue-200">Charges before credits</p>
        <div id="bill-chart" className="space-y-4 mt-3">{[["Atlas Large","$750.00",58.59],["Atlas Mini","$370.00",28.91],["Vector Embed","$160.00",12.5]].map(([name,cost,width])=>
          <div key={name}><div className="flex flex-wrap gap-2 justify-between text-sm"><span>{name}</span><span>{cost}</span></div><div className="h-2 mt-2 bg-slate-700 rounded-full overflow-hidden"><div className="bg-emerald-300 h-full" style={{width:width+"%"}} /></div></div>)}</div>
        <p id="bill-signal" className="border-t border-slate-600 pt-4 mt-6 text-sm text-slate-100">$80.00 on a timed-out row · $20.00 on a repeated ID</p>
      </div>
    </header>
    <noscript>JavaScript is required for in-browser analysis. Download the command-line analyzer above for offline use.</noscript>
    <section hidden id="bill-result" aria-labelledby="bill-heading" data-markdown-exclude="" className="mt-7 rounded-2xl border border-blue-200 bg-white p-5 sm:p-7 scroll-mt-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="bill-heading" tabIndex={-1} className="text-2xl font-bold tracking-tight">Audit findings</h2>
        <div className="flex gap-4 text-sm"><button id="bill-download" type="button" className={link}>Save JSON report</button><button id="bill-clear" type="button" className={link}>Clear report</button></div>
      </div>
      <div className="grid md:grid-cols-2 gap-7 mt-5">
        <div>
          <div id="bill-scenario" hidden className="mb-5 rounded-xl border border-slate-200 p-4">
            <h3 className="font-semibold">What if the provider issued a credit?</h3>
            <p className="mt-1 text-sm text-slate-700">Explore two flagged rows in this sample. Neither is a confirmed billing error.</p>
            <label className="flex items-center gap-3 py-3"><input className="size-5 accent-blue-700" type="checkbox" id="bill-timeout" />$80 timed-out request</label>
            <label className="flex items-center gap-3 pb-3"><input className="size-5 accent-blue-700" type="checkbox" id="bill-repeat" />$20 repeated request ID</label>
            <p className="border-t pt-3 text-sm">Hypothetical net spend</p>
            <output id="bill-adjusted" className="block text-2xl font-bold tabular-nums text-blue-800">$1,240.00</output>
            <p className="mt-1 text-sm text-slate-600">The original report stays unchanged.</p>
            <button id="bill-use-file" type="button" className="mt-4 bg-blue-700 hover:bg-blue-800 text-white px-4 py-3 rounded-lg font-semibold">Check my own CSV or JSON</button>
          </div>
          <p id="bill-overview" className="font-semibold text-blue-800" />
          <ul id="bill-notes" className="list-disc space-y-3 pl-5 mt-3 text-slate-800"></ul>
          <p id="bill-coverage" className="mt-4 text-sm text-slate-600"></p>
          <p className="mt-3 text-sm text-slate-600">Flags can overlap. Verify them against your invoice. The JSON report includes model or line-item labels, dates and totals. Review before sharing.</p>
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer py-2 text-blue-700 font-medium">Compare with a previous bill</summary>
            <label className="block mt-2">Choose a matching period and scope
              <input id="bill-previous" className="block mt-2 w-full file:bg-blue-100 file:text-blue-800 file:rounded-lg file:px-3 file:py-2 file:mr-2" type="file" accept=".csv,.json,text/csv,application/json" />
            </label>
            <p id="bill-change" className="mt-2 font-medium" role="status"></p>
          </details>
        </div>
        <div className="rounded-xl p-5 bg-blue-50 text-slate-900">
          <h3 className="text-xl font-semibold tracking-tight">Want a second opinion?</h3>
          <p className="text-sm mt-2">Request a free follow-up about one workload. We’ll receive your contact details and selections only. No bill, report or payment required.</p>
          <form id="audit-contact" method="post" action="/api/bill-review">
            <label className="mt-4 block text-sm font-medium">Work email<input id="audit-email" type="email" autoComplete="email" maxLength={254} required className={control}/></label>
            <label className="mt-3 block text-sm font-medium">Actual monthly AI spend<select id="audit-spend" defaultValue="" required className={control}>
              <option disabled value="">Choose a range</option><option value="below-1k">Under $1,000</option><option value="1k-5k">$1,000 to $4,999</option><option value="5k-plus">$5,000 or more</option><option value="unknown">Unsure</option>
            </select></label>
            <label className="mt-3 block text-sm font-medium">What do you want to check?<select id="audit-goal" defaultValue="charges" required className={control}>
              <option value="charges">Unexpected charges</option><option value="switch">Switching models or self-hosting</option><option value="margin">Cost per customer or task</option>
            </select></label>
            <p className="mt-3 text-sm">By requesting a review, you agree to email about this request. <a href="/privacy" className={link}>Privacy</a></p>
            <button type="submit" className="w-full bg-blue-700 hover:bg-blue-800 text-white rounded-lg font-semibold mt-4 py-3">Request a free follow-up</button>
          </form>
          <p role="status" tabIndex={-1} id="audit-response" className="mt-2 text-blue-900 font-medium"></p>
        </div>
      </div>
    </section>
  </div>;
}
