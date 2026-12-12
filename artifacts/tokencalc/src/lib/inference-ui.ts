import { benchmark, calculate, example, type Scenario } from "./inference";
import { mountAudit } from "./audit-ui";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (n: number) => n > 0 && n < 0.005 ? "under $0.01" : usd.format(n);
const count = (n: number) => n > 0 && n < 0.001 ? "<0.001" : n.toLocaleString("en-US", { maximumFractionDigits: 3 });
const fields = Object.keys(example) as (keyof Scenario)[];
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const input = (id: string) => el<HTMLInputElement>(id);
const put = (id: string, value: string) => { el(id).textContent = value; };

export function mountCalculator() {
  const stopAudit = mountAudit();
  const events = new AbortController();
  const { signal } = events;
  let edited = false;
  let source = "direct";
  const track = (event: string) => {
    // No rates, volumes, file contents, email or spend range in analytics.
    (window as Window & { gtag?: (...args: unknown[]) => void }).gtag?.("event", event, {
      product: "inference", entry_point: source, page_location: location.origin + "/"
    });
  };
  const params = new URLSearchParams(location.hash.slice(1));
  const entry = params.get("from");
  if (entry && ["prices","compare","tools","margin","report"].includes(entry)) {
    source = entry;
    el("self-host").scrollIntoView();
  }
  const rates = ["inputRate","outputRate"].map(k => Number(params.get(k) || NaN));
  if (rates.every(n => Number.isFinite(n) && n >= 0 && n <= 1e9)) {
    input("inputRate").value = String(Number(rates[0].toPrecision(10)));
    input("outputRate").value = String(Number(rates[1].toPrecision(10)));
    put("mobile-mode", "Selected rates · example workload");
    const model = (params.get("model") || "Selected model").slice(0,80);
    put("assumption", model + " API rates applied. Other values are examples.");
  }

  let report = "";
  function render(interacted = true) {
    if (interacted) put("mobile-mode", "Monthly estimate");
    el("report").hidden = true;
    put("copy-status", "");
    const s = { ...example };
    for (const key of fields) s[key] = input(key).valueAsNumber;
    let result;
    try {
      result = calculate(s);
    } catch (error) {
      el("numbers").hidden = true;
      put("verdict", "Check the inputs");
      put("mobile-estimate", "Check the inputs");
      put("advice", (error as Error).message);
      return;
    }
    const { api, total, spill, fixed, savings, served, outputCapacityM, feasible, breakEvenM } = result;
    el("numbers").hidden = false;
    const verdict = Math.abs(savings) < 0.005 ? "Within one cent" :
      (savings > 0 ? (served < 1 ? "Hybrid" : "Self-hosting") : "API") + " saves " + money(Math.abs(savings)) + "/mo";
    const advice = served < 1
      ? "Your GPUs cover " + count(Math.floor(served * 1000) / 10) + "% of demand. The API handles the rest."
      : "Your GPUs can cover this volume at a steady load. Check peak traffic and latency before switching.";
    const threshold = feasible && breakEvenM !== null
      ? count(breakEvenM) + "M total tokens / mo"
      : "No savings within GPU capacity";
    const capacity = count(outputCapacityM) + "M output tokens / mo";
    put("verdict", verdict);
    put("mobile-estimate", verdict);
    put("advice", advice);
    put("cost0", money(api));
    put("cost1", money(total));
    const scale = Math.max(api,total) || 1;
    for (const [id, value] of Object.entries({bar0: api, bar1: fixed, "overflow-bar": spill})) {
      el(id).style.width = (value * 100 / scale) + "%";
    }
    put("breakdown", money(fixed) + " fixed + " + money(spill) + " API overflow");
    put("threshold", threshold);
    put("capacity", capacity);
    report = [
      "## Inference cost comparison", verdict, advice,
      "- Monthly workload: " + s.inputM + "M input / " + s.outputM + "M output",
      "- API: " + money(api) + " ($" + s.inputRate + " / $" + s.outputRate + " per million input / output)",
      "- GPUs + overflow: " + money(total) + " ($" + s.hourly + "/h × 730 h + $" + s.overhead + " overhead + " + money(spill) + " overflow)",
      "- Capacity: " + capacity + " at " + s.tps + " output tokens/s with " + s.reserve + "% reserved",
      "- Break-even: " + threshold,
      "Assumes steady load, equivalent quality and a constant token mix. Validate peak latency.",
      "[Run the comparison in LLM Margin](https://llmmargin.com/#from=report)"
    ].join("\n");
    if (!edited && interacted) {
      edited = true;
      track("inference_calculated");
    }
  }
  render(false);
  let revision = 0;
  for (const k of fields) input(k).addEventListener("input", () => {
    if (k === "tps") {
      revision++;
      put("benchmark-status", "");
    }
    if (k === "inputRate" || k === "outputRate") put("assumption", "Use effective rates in USD after discounts.");
    render();
  }, { signal });
  el("reset-estimate").addEventListener("click", () => {
    revision++;
    for (const k of fields) input(k).value = String(example[k]);
    put("assumption", "Illustrative values in USD. Replace them with your own.");
    put("benchmark-status", "");
    put("mobile-mode", "Example estimate");
    render(false);
  }, { signal });
  input("benchmark").addEventListener("change", async () => {
    const file = input("benchmark").files?.[0];
    if (!file) return;
    input("benchmark").value = "";
    const current = ++revision;
    try {
      if (file.size > 10_000_000) throw new Error();
      const { tps, source } = benchmark(JSON.parse(await file.text()));
      if (signal.aborted || current !== revision) return;
      if (tps < 0.000001 || tps > 1e9) throw new Error();
      input("tps").value = String(Number(tps.toPrecision(8)));
      put("benchmark-status", source + " speed applied. Check that the benchmark matches your traffic.");
      render();
      track("inference_benchmark_imported");
    } catch {
      if (!signal.aborted && current === revision) put("benchmark-status", "Speed unchanged. Use valid JSON under 10 MB from a vLLM run with zero failures or a complete Ollama response.");
    }
  }, { signal });
  el("copy-report").addEventListener("click", async () => {
    const text = report;
    try {
      await navigator.clipboard.writeText(text);
      if (signal.aborted) return;
      put("copy-status", "Copied with your numbers. Review before sharing.");
      track("inference_report_copied");
    } catch {
      if (signal.aborted) return;
      const box = el<HTMLTextAreaElement>("report");
      box.hidden = false;
      box.value = text;
      box.select();
      put("copy-status", "Copy the selected report. It includes your numbers.");
    }
  }, { signal });
  el("download-cli").addEventListener("click", () => track("inference_cli_clicked"), { signal });
  const form = el<HTMLFormElement>("pilot-form");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = form.querySelector("button")!;
    if (button.disabled) return;
    button.disabled = true;
    put("pilot-status", "Submitting…");
    try {
      const response = await fetch("/api/inference-pilot", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: input("pilot-email").value, spend: el<HTMLSelectElement>("pilot-spend").value,
          source, consent: true, offer: "weekly-99-v1" })
      });
      if (signal.aborted) return;
      if (response.status === 429) put("pilot-status", "Too many requests. Try again in a minute.");
      else if (response.status === 400) put("pilot-status", "Check your email address and spend range.");
      else if (!response.ok || !(await response.json()).accepted) throw new Error();
      else {
        form.reset();
        form.hidden = true;
        put("pilot-status", "Request received. We may email you about the pilot. There’s no charge.");
        el("pilot-status").focus();
        track("inference_pilot_requested");
      }
    } catch {
      if (!signal.aborted) put("pilot-status", "We couldn’t confirm your request. Please try again.");
    } finally {
      button.disabled = false;
    }
  }, { signal });
  return () => { events.abort(); stopAudit(); };
}
