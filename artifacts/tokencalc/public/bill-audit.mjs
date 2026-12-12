/*!
 * LLM Margin AI bill analyzer • https://llmmargin.com/
 * MIT License
 * Copyright (c) 2026 LLM Margin
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

// Single dependency-free module for both browser and Node. Node 22+ usage:
// node bill-audit.mjs analyze bill.csv --budget 500 --compare previous.csv --json
// No prompts, raw request IDs, user names or file paths are included in a report.
export const MAX_BYTES = 10_000_000;
const MAX_ROWS = 100000;
const bad = message => { throw new Error(message); };
const keyOf = k => k.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/_+$/g, "");
const has = v => v !== null && v !== undefined && v !== "";
const first = (...items) => items.find(has);

function parseCSV(str) {
  let row = [], field = "", quoted = false, ended = false, keys;
  const rows = [];
  for (let i = 0; i <= str.length; i++) {
    const c = str[i] ?? "\n";
    if (quoted) {
      if (c !== '"') field += c;
      else if (str[i+1] === '"') { field += '"'; i++; }
      else { quoted = false; ended = true; }
      continue;
    }
    if (c === "," || c === "\n" || c === "\r") {
      row.push(field.trim());
      if (row.length > 256) bad("Too many columns. Export only the columns you need.");
      field = ""; ended = false;
      if (c === ",") continue;
      if (row.some(Boolean)) {
        if (!keys) {
          keys = row.map(keyOf);
          if (new Set(keys).size !== keys.length) bad("Duplicate CSV headings. Give each column a unique name.");
        } else {
          if (row.length !== keys.length) bad("Column count differs on data row " + (rows.length+1) + ".");
          rows.push(Object.fromEntries(keys.map((k,j) => [k,row[j]])));
          if (rows.length > MAX_ROWS) bad("Use up to 100,000 rows per file.");
        }
      }
      row = [];
    } else if (c === '"' && !field && !ended) quoted = true;
    else if (ended || c === '"') bad("Check CSV quotes and delimiters. Use commas between fields.");
    else field += c;
  }
  if (quoted) bad("A CSV quote was left open.");
  return rows;
}

function decode(text) {
  if (typeof text !== "string" || new TextEncoder().encode(text).length > MAX_BYTES)
    bad("Choose a CSV or JSON file up to 10 MB.");
  const s = text.trim();
  if (!s || s.includes("\0") || s.includes("\uFFFD")) bad("Use a nonempty UTF-8 CSV or JSON file.");
  if (!/^[{[]/.test(s)) return { rows:parseCSV(s), format:"USD CSV" };
  let obj;
  try { obj = JSON.parse(s); } catch { bad("Invalid JSON. Export a JSON array or a complete cost report."); }
  const arr = Array.isArray(obj) ? obj : obj?.data ?? [obj];
  if (!Array.isArray(arr)) bad("Expected an array of cost records.");
  const rows = [];
  let format;
  for (const entry of arr) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) bad("Invalid JSON record.");
    const bucket = Array.isArray(entry.results);
    const type = bucket ? entry.starting_at ? "Claude Cost Report (cents)" : "OpenAI Costs" : "USD JSON";
    if (format && format !== type) bad("Use one export format per file.");
    format = type;
    for (const r of bucket ? entry.results : [entry]) {
      if (!r || typeof r !== "object" || Array.isArray(r)) bad("Invalid cost record.");
      if (type === "OpenAI Costs") {
        if (!has(r.amount?.value) || !r.amount.currency) bad("Use an OpenAI Costs report with amount.value and currency, not token usage.");
        rows.push({cost_usd:r.amount.value, currency:r.amount.currency, model:r.model || r.line_item, date:entry.start_time});
      } else if (bucket) {
        if (typeof r.amount !== "string" || !r.currency || !entry.ending_at) bad("Expected legacy Claude Cost Report amounts in cents.");
        rows.push({cost_cents:r.amount, currency:r.currency, model:r.model || r.cost_type, date:entry.starting_at});
      } else {
        const kv = Object.entries(r).map(([k,v])=>[keyOf(k),v]);
        const flat = Object.fromEntries(kv);
        if (Object.keys(flat).length !== kv.length) bad("Ambiguous JSON keys.");
        if (r.usage && typeof r.usage === "object") {
          flat.cost_usd ??= r.usage.cost;
          flat.input_tokens ??= r.usage.prompt_tokens;
          flat.output_tokens ??= r.usage.completion_tokens;
        }
        rows.push(flat);
      }
      if (rows.length > MAX_ROWS) bad("Use up to 100,000 rows per file.");
    }
  }
  return {rows,format,partial:!!(obj.has_more || obj.next_page || obj.next_page_id)};
}

function numeric(v, position, field) {
  const raw = String(v ?? "").trim().replace(/^\$/,"");
  if (!(typeof v === "number" || typeof v === "string") ||
      !/^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+|\.\d+)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(raw) ||
      (raw.startsWith(".") && raw.split(".").length > 2))
    bad("Check " + field + " on data row " + position + ". Use plain numbers with a decimal point.");
  const n = Number(raw.replaceAll(",",""));
  if (!Number.isFinite(n) || Math.abs(n)>1e12) bad("Out-of-range " + field + " on row " + position + ".");
  return n;
}

function dayOf(v) {
  if (!has(v)) return null;
  if (typeof v === "number" || /^\d{10}(?:\d{3})?$/.test(String(v))) {
    const date = new Date(Number(v)*(Number(v)<1e12?1000:1));
    return Number.isFinite(date.getTime()) ? date.toISOString().slice(0,10) : null;
  }
  const s = String(v);
  if (!/^\d{4}-\d\d-\d\d(?:$|[T ])/.test(s)) return null;
  const date = new Date(s.slice(0,10)+"T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===s.slice(0,10) ? s.slice(0,10) : null;
}
const round = x => Number(x.toFixed(10));
const money = x => x!==0 && Math.abs(x)<.005 ? (x<0?"-":"")+"<$0.01" :
  x.toLocaleString("en-US",{style:"currency",currency:"USD"});
const add = (map,key,n) => map.set(key,(map.get(key)||0)+n);

export function analyze(text, {budget}={}) {
  const {rows,format,partial} = decode(text);
  if (!rows.length) bad("No charge rows found. Include a cost_usd column or a supported cost report.");
  if (budget !== undefined && (!Number.isFinite(budget) || budget<0)) bad("Use a nonnegative USD budget.");
  if (partial && budget !== undefined) bad("This export has more pages. Use the complete export for a budget check.");
  const groups = new Map(), days = new Map(), seen = new Set();
  let charges=0, credits=0, failed=0, statusRows=0, failureRows=0, repeated=0, repeatRows=0;
  let tokenRows=0, inputTokens=0, outputTokens=0, dates=0, labeled=0;
  for (const [index,row] of rows.entries()) {
    const i = index+1;
    if (has(row.currency) && String(row.currency).trim().toUpperCase()!=="USD") bad("Only USD is supported. Check row "+i+".");
    const priceKeys = ["cost_usd","usd_cost","total_cost_usd","cost","total_cost","spend","cost_cents"].filter(k=>has(row[k]));
    if (priceKeys.length!==1) bad("Row "+i+" needs exactly one charge field. Use cost_usd, cost, total_cost, spend or cost_cents. Token counts alone cannot establish billed cost.");
    const price = priceKeys[0];
    const amount = numeric(row[price],i,price)/(price==="cost_cents"?100:1);
    if (amount<0) { credits-=amount; continue; }
    charges+=amount;
    const model = first(row.model,row.model_name,row.line_item);
    if (has(model) && typeof model!=="string") bad("Invalid model label on row "+i+".");
    const name = model?.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g," ").trim();
    if (name) labeled++;
    add(groups,name||"Unattributed",amount);
    const date = dayOf(first(row.date,row.timestamp,row.start_time,row.starttime,row.created_at));
    if (date) {dates++; add(days,date,amount);}
    const rawId=first(row.request_id,row.generation_id);
    const id=Number.isSafeInteger(rawId)?String(rawId):rawId;
    if (typeof id === "string" && id.trim()) {
      if (seen.has(id)) {repeated+=amount;repeatRows++;}
      seen.add(id);
    }
    const status = String(first(row.status,row.status_code,row.response_status)??"").toLowerCase().trim();
    if (/^(failed|failure|error|timeout|timed_out|[45]\d\d)$/.test(status)) {
      failureRows++; statusRows++; failed+=amount;
    } else if (/^(ok|success|succeeded|completed|2\d\d)$/.test(status)) statusRows++;
    const a=first(row.input_tokens,row.prompt_tokens), b=first(row.output_tokens,row.completion_tokens);
    if (has(a) && has(b)) {
      const count=[numeric(a,i,"input tokens"),numeric(b,i,"output tokens")];
      if (count.some(v=>v<0 || !Number.isSafeInteger(v))) bad("Token counts must be nonnegative whole numbers on row "+i+".");
      inputTokens+=count[0];outputTokens+=count[1];tokenRows++;
    }
  }
  const sorted = [...groups].sort((a,b)=>b[1]-a[1]);
  const byModel=sorted.map(([name,usd])=>({name,usd:round(usd),share:charges?round(usd/charges):0}));
  const peak=[...days].sort((a,b)=>b[1]-a[1])[0];
  const findings=[];
  if (partial) findings.push("This report has another page. Totals only cover the supplied rows.");
  if (repeatRows) findings.push(money(repeated)+" appears on "+repeatRows+" later "+(repeatRows===1?"row":"rows")+" with repeated request IDs. Check for duplicate exports or split charges. All rows remain counted.");
  if (failureRows) findings.push(money(failed)+" appears on "+failureRows+" failed or timed-out "+(failureRows===1?"row.":"rows.")+" Inspect retry limits and error codes before changing providers.");
  if (byModel.length && labeled && charges>0 && sorted[0][0]!=="Unattributed") findings.push("The largest model or line item accounts for "+(100*byModel[0].share).toFixed(1)+"% of charges. Reducing that item by 20% would lower the bill by "+money(byModel[0].usd*.2)+" if everything else stayed constant.");
  if (days.size>1 && peak[1]>0) findings.push("Highest observed day was "+peak[0]+" at "+money(peak[1])+". Compare traffic and release history for that date.");
  if (!labeled) findings.push("No model breakdown. Export costs grouped by model or line item to locate the biggest expense.");
  if (!findings.length) findings.push("No flagged spend in the supplied fields. Check coverage before drawing conclusions.");
  return {format,rows:rows.length,partial:!!partial,chargesUSD:round(charges),creditsUSD:round(credits),netUSD:round(charges-credits),
    budgetDifferenceUSD:budget===undefined?null:round(charges-credits-budget),byModel,
    coverage:{statusRows,tokenRows,datedRows:dates,labeledRows:labeled},inputTokens,outputTokens,
    failedUSD:round(failed),failureRows,repeatedIdUSD:round(repeated),repeatRows,
    byDay:[...days].sort().map(([date,usd])=>({date,usd:round(usd)})),findings};
}

export function compare(current, prior) {
  if (current.partial || prior.partial) bad("Use complete exports for both periods.");
  return {previousUSD:prior.netUSD,changeUSD:round(current.netUSD-prior.netUSD),
    percent:prior.netUSD>0?round(100*(current.netUSD-prior.netUSD)/prior.netUSD):null};
}

async function cli() {
  const {readFileSync,statSync}=await import("node:fs");
  const args=process.argv.slice(2);
  if (args[0]==="analyze") args.shift();
  if (!args.length || args.includes("--help")) {
    console.log("node bill-audit.mjs analyze FILE [--compare PREVIOUS] [--budget USD] [--json] [--fail-over-budget]");
    return;
  }
  const file=args.shift();
  let budget,previous,asJson=false,fail=false;
  while (args.length) {
    const arg=args.shift();
    if (arg==="--json") asJson=true;
    else if (arg==="--fail-over-budget") fail=true;
    else if (arg==="--budget") budget=Number(args.shift());
    else if (arg==="--compare" && args[0]) previous=args.shift();
    else bad("Unknown or incomplete option. Use --help.");
  }
  if (fail && budget===undefined) bad("Provide --budget for --fail-over-budget.");
  const read = path => {
    const info=statSync(path);
    if (!info.isFile() || info.size>MAX_BYTES) bad("Use a regular file of at most 10 MB.");
    return readFileSync(path,"utf8");
  };
  const report=analyze(read(file),{budget});
  if (previous) report.comparison=compare(report,analyze(read(previous)));
  if (asJson) console.log(JSON.stringify(report,null,2));
  else {
    console.log("LLM Margin | "+report.rows+" rows | "+money(report.netUSD)+" net | "+money(report.creditsUSD)+" credits");
    for (const m of report.byModel.slice(0,10)) console.log(money(m.usd), m.name);
    for (const note of report.findings) console.log("- "+note);
    if (previous) console.log("Change from supplied comparison file",money(report.comparison.changeUSD));
    if (budget!==undefined) console.log("Net minus budget",money(report.budgetDifferenceUSD));
    console.log("Flags can overlap. Check the original bill. Missing status data cannot prove zero failures.");
  }
  if (fail && report.budgetDifferenceUSD>0) process.exitCode=2;
}
if (typeof process!=="undefined" && process.versions?.node && process.argv[1]) {
  const {pathToFileURL}=await import("node:url");
  if (pathToFileURL(process.argv[1]).href===import.meta.url) {
    try { await cli(); }
    catch (error) { console.error(error.code ? "Unable to read the local file." : error.message); process.exitCode=1; }
  }
}
