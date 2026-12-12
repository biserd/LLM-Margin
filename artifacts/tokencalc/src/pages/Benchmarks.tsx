import original from "../../../../benchmarks/invoice-v1/results.json";
import followup from "../../../../benchmarks/invoice-v1/no-example.json";

const labels = {qwen:"Qwen2.5 0.5B",smol:"SmolLM2 360M"};
type Key = keyof typeof labels;
const models = Object.keys(labels) as Key[];
const studies = [original,followup];
const repo="https://github.com/biserd/LLM-Margin/tree/main/benchmarks/invoice-v1";
const link="text-blue-700 underline underline-offset-4";
const usd=(n:number)=>"$"+n.toFixed(2);

export default function Benchmarks(){
  return <article className="bg-slate-50 text-slate-950">
    <title>Qwen vs SmolLM2 | Invoice Extraction CPU Benchmark</title>
    <meta name="description" content="We tested Qwen2.5 0.5B and SmolLM2 360M on 24 synthetic invoices with two prompt variants. See exact matches, latency, failures and runnable code."/>
    <link rel="canonical" href="https://llmmargin.com/benchmarks"/>
    <div className="max-w-5xl mx-auto px-4 py-12 sm:py-16">
      <p className="uppercase text-xs text-blue-700 font-bold tracking-widest">LLM Margin research · December 12, 2026</p>
      <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-balance mt-4">Qwen vs SmolLM2 on invoice extraction</h1>
      <p className="mt-5 text-lg text-slate-700 max-w-3xl">Can a small open model read the balance due on a laptop CPU? We gave two models the same 24 synthetic text invoices. Then we removed one example from the prompt and ran the test again.</p>
      <div className="grid sm:grid-cols-2 gap-4 mt-7">{models.map(id=>
        <section key={id} className="bg-[#091831] text-white rounded-2xl p-6">
          <h2 className="font-medium text-blue-100">{labels[id]} Instruct</h2>
          <p className="mt-4 text-sm text-slate-300">Exact matches across two passes</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums">{original.summary[id].correct}/48 <span aria-hidden="true" className="text-slate-400">→</span><span className="sr-only"> changing to </span> <span className="text-emerald-300">{followup.summary[id].correct}/48</span></p>
          <p className="text-sm text-slate-300 mt-2">With example → Without example</p>
        </section>)}</div>
      <div className="bg-white border rounded-2xl p-5 mt-5">
        <h2 className="text-xl font-semibold">What changed?</h2>
        <p className="mt-2 text-slate-700">In the first test, neither model read a single reordered invoice correctly. We saw responses repeat the example amount of $20.00, so we tried a second prompt without the worked example. This follow-up was exploratory. The same 24 cases were reused throughout.</p>
        <p className="mt-2 text-slate-700">Both models still made mistakes. Check critical fields against independent labels before automating payments. A fast response with the wrong amount is a failed task.</p>
      </div>
      {studies.map((study,j)=><section key={j} className="mt-10">
        <p className="text-sm text-blue-700 font-semibold">Test {j+1}</p>
        <h2 className="text-2xl font-bold mt-1">{j?"Without the example":"With a worked example"}</h2>
        <div className="grid sm:grid-cols-2 gap-4 mt-4">
          {models.map(id=>{
            const s=study.summary[id];
            const samples=study.runs.filter(r=>r.model===id).flatMap(r=>r.samples);
            return <div key={id} className="bg-white border rounded-xl p-5">
              <h3 className="font-semibold text-lg">{labels[id]}</h3>
              {["standard","payment","reordered"].map((group,i)=>{
                const rows=samples.filter(x=>x.id.startsWith(group+"-"));
                const hits=rows.filter(x=>x.correct).length;
                return <div key={group} className="mt-4">
                  <div className="flex justify-between gap-3 text-sm"><span>{["Standard total","Payment applied","Balance printed first"][i]}</span><strong>{hits} / {rows.length}</strong></div>
                  <div className="h-2 rounded-full bg-slate-200 overflow-hidden mt-2" aria-hidden="true"><div className="bg-blue-600 h-full" style={{width:100*hits/rows.length+"%"}}/></div>
                </div>
              })}
              <dl className="border-t mt-5 pt-4 space-y-2 text-sm tabular-nums">
                <div className="flex justify-between"><dt>Median latency</dt><dd>{(s.p50/1000).toFixed(2)} s</dd></div>
                <div className="flex justify-between"><dt>95th percentile</dt><dd>{(s.p95/1000).toFixed(2)} s</dd></div>
                <div className="flex justify-between"><dt>Seconds per correct result</dt><dd>{s.secondsPerCorrect?.toFixed(2)??"n/a"}</dd></div>
                <div className="flex flex-wrap justify-between"><dt>Per 1,000 correct at $1/hour</dt><dd className="font-semibold">{s.correct?usd(s.seconds/s.correct*1000/3600):"n/a"}</dd></div>
              </dl>
            </div>;
          })}
        </div>
        <details className="mt-4 text-slate-800">
          <summary className="cursor-pointer font-medium">Read the exact prompt and one test case</summary>
          <pre className="mt-3 whitespace-pre-wrap text-sm bg-white border rounded-lg p-4">{study.prompt+study.cases[1].invoice}</pre>
          <p className="my-3 text-sm">Expected balance is {study.cases[1].expected}. The model could only output a decimal number with two digits after the point.</p>
        </details>
        <a className={link+" block mt-3"} href={j?"/invoice-no-example.json":"/invoice-results.json"} download>Download test {j+1} inputs, answers and timings (JSON)</a>
      </section>)}
      <section className="mt-10 space-y-4 text-slate-700">
        <h2 className="text-2xl font-bold text-slate-950">How to reproduce this test</h2>
        <p>We used an Intel Core i5-1135G7 CPU with four threads, one request at a time, no GPU offload, llama.cpp build 13171 and Q4_K_M quantized weights. Each test ran two passes of eight cases per layout. Model order reversed on the second pass. Temperature was zero. The runner shuffles with fixed seeds, disables prompt caching and discards one warm-up per model and pass.</p>
        <p>We scored the exact printed unpaid balance. These are 24 distinct text cases built from eight sets of amounts, repeated twice per model and prompt. They do not test OCR, scanned PDFs or general model quality. The two prompts ran sequentially on a shared laptop. Background load and hardware can affect latency.</p>
        <p>Seconds per correct result divides all timed requests, including mistakes, by correct responses. The $1/hour example scales that observed time to 1,000 correct answers. This hypothetical rate excludes human review, idle time, electricity and setup. It is not a measured bill or a GPU forecast.</p>
        <p><a className={link} href={repo}>Get the runner, pinned model hashes and commands on GitHub</a></p>
        <p>Model sources include <a href="https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF" className={link}>Qwen</a> and <a href="https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF" className={link}>SmolLM2</a>.</p>
      </section>
      <div className="mt-10 rounded-2xl bg-blue-100 p-6"><h2 className="font-bold text-xl">Check your actual costs</h2>
        <p className="mt-2">Find your largest charges and compare two exports locally.</p>
        <a className="inline-block px-5 py-3 rounded-lg mt-4 bg-blue-700 text-white font-semibold" href="/?utm_source=invoice_benchmark">Audit my AI bill for free</a>
      </div>
    </div>
  </article>;
}
