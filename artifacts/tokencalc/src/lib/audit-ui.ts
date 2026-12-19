// All parsing stays in the browser. Only fixed event names and a sample/real
// flag enter analytics. Neither the source nor the report is posted.
type Report = {
  format: string; rows: number; netUSD: number; chargesUSD: number; creditsUSD: number;
  partial: boolean; failedUSD: number; repeatRows: number; repeatedIdUSD: number;
  byModel: {name:string; usd:number; share:number}[]; findings:string[];
  coverage: {statusRows:number;tokenRows:number;datedRows:number};
  comparison?: {previousUSD:number;changeUSD:number;percent:number|null};
};
type Engine = { analyze: (text:string)=>Report; compare: (a:Report,b:Report)=>Report["comparison"] };
const url = "/bill-audit.mjs";
const engine = ():Promise<Engine> => import(/* @vite-ignore */ url);
const get = (id:string) => document.getElementById(id)!;
const input = (id:string) => get(id) as HTMLInputElement;
const put = (id:string,value:string) => { get(id).textContent=value; };
const dollars = (n:number) => n>0 && n<.005 ? "<$0.01" : n.toLocaleString("en-US",{style:"currency",currency:"USD"});
const track = (event:string, sample:boolean) => {
  // Keep sample activity separate even when GA4 custom dimensions are unavailable.
  const name=sample ? event.replace(/^bill_audit_(started|completed|error)$/, "bill_sample_$1") : event;
  try { (window as Window & {gtag?:(...args:unknown[])=>void}).gtag?.("event",name,{
    product:"bill_audit",entry_point:sample?"sample":"file",page_location:location.origin+"/",
  }); } catch { /* Analytics must never prevent a local audit. */ }
};
function draw(report:Report, sample:boolean) {
  const {rows,chargesUSD,creditsUSD,netUSD,byModel,coverage:c}=report;
  const meta=rows+" rows · "+dollars(chargesUSD)+" charges · "+dollars(creditsUSD)+" credits";
  put("bill-badge",sample?"Sample bill":report.partial?"Partial export":"Your export");
  put("bill-total",dollars(netUSD));
  put("bill-meta",meta);
  put("bill-heading",sample?"Sample audit":"Your audit");
  put("bill-overview",dollars(netUSD)+" net · "+report.format+" · "+rows+" rows");
  const items=byModel.slice(0,3);
  if (byModel.length>3) {
    const usd=byModel.slice(3).reduce((acc,item)=>acc+item.usd,0);
    items.push({name:"Other items",usd,share:chargesUSD?usd/chargesUSD:0});
  }
  const chart=get("bill-chart");
  const template=chart.firstElementChild!.cloneNode(true) as HTMLElement;
  chart.replaceChildren();
  for (const m of items.length?items:[{name:"No positive charges",usd:0,share:0}]) {
    const item=template.cloneNode(true) as HTMLElement;
    const [label,amount]=item.querySelectorAll("span");
    label.textContent=m.name;
    label.style.overflowWrap="anywhere";
    amount.textContent=dollars(m.usd);
    (item.lastElementChild!.firstElementChild as HTMLElement).style.width=m.share*100+"%";
    chart.append(item);
  }
  put("bill-signal",(c.statusRows?dollars(report.failedUSD)+" on failed rows":"Status unavailable")+
      (report.repeatRows?" · "+dollars(report.repeatedIdUSD)+" on repeated IDs":""));
  get("bill-notes").replaceChildren(...report.findings.map(note=>{
    const li=document.createElement("li");li.textContent=note;return li;
  }));
  put("bill-coverage","Coverage across "+rows+" rows (including credits) · "+c.statusRows+" with recognized status · "+c.datedRows+" dated · "+c.tokenRows+" with both token counts. Missing fields limit checks.");
  get("bill-scenario").hidden=!sample;
  if (sample) put("bill-adjusted",dollars(netUSD));
  get("bill-result").hidden=false;
  get("bill-heading").focus({preventScroll:true});
  get("bill-result").scrollIntoView({block:"start"});
}

async function read(file:File) {
  if (file.size>10000000) throw new Error("Choose a file up to 10 MB.");
  return file.text();
}

export function mountAudit() {
  const ctl=new AbortController(), {signal}=ctl;
  let report:Report|undefined, sample=false, revision=0, comparing=0;
  const form=get("audit-contact") as HTMLFormElement;
  let requested=false;
  const original=get("bill-summary").cloneNode(true);
  function clear() {
    revision++; comparing++;
    report=undefined;
    get("bill-summary").replaceWith(original.cloneNode(true));
    get("bill-result").hidden=true;
    get("bill-notes").replaceChildren();
    for(const key of ["bill-error","bill-overview","bill-coverage","bill-change"]) put(key,"");
    input("bill-previous").value="";
    form.reset();
    input("bill-repeat").checked=false;
    input("bill-timeout").checked=false;
    get("bill-scenario").hidden=true;
    if (!requested) put("audit-response","");
  }
  async function audit(file?:File) {
    clear();
    const id=revision;
    sample=!file;
    track("bill_audit_started",sample);
    put("bill-error","Reading locally…");
    try {
      const parser=await engine();
      const text=file?await read(file):await fetch("/sample-bill.csv").then(r=>{
        if(!r.ok) throw new Error("Sample unavailable. Try again.");
        return r.text();
      });
      if (signal.aborted || id!==revision) return;
      report=parser.analyze(text);
      put("bill-error","");
      draw(report,sample);
      track("bill_audit_completed",sample);
    } catch (e) {
      if (signal.aborted || id!==revision) return;
      report=undefined;
      put("bill-error",e instanceof Error && !(e instanceof TypeError)?e.message:"Could not read the bill. Check the file and retry.");
      track("bill_audit_error",sample);
    }
  }
  input("bill-file").addEventListener("change",()=>{
    const file=input("bill-file").files?.[0];
    input("bill-file").value="";
    if(file) void audit(file);
  },{signal});
  get("bill-example").addEventListener("click",()=>void audit(),{signal});
  get("bill-use-file").addEventListener("click",()=>input("bill-file").click(),{signal});
  for (const key of ["bill-timeout","bill-repeat"]) input(key).addEventListener("change",()=>{
    if (!sample || !report) return;
    // In this fixed fixture the timeout and repeated ID are separate rows.
    const credit=(input("bill-timeout").checked?report.failedUSD:0)
      +(input("bill-repeat").checked?report.repeatedIdUSD:0);
    put("bill-adjusted",dollars(report.netUSD-credit));
  },{signal});
  get("bill-clear").addEventListener("click",()=>{
    clear(); input("bill-file").focus();
  },{signal});
  input("bill-previous").addEventListener("change",async()=>{
    const file=input("bill-previous").files?.[0];
    input("bill-previous").value="";
    if(!report||!file) return;
    const id=++comparing;
    delete report.comparison;
    put("bill-change","Comparing locally…");
    try {
      const parser=await engine();
      const text=await read(file);
      if(signal.aborted||id!==comparing||!report) return;
      const prev=parser.analyze(text);
      if(prev.partial||report.partial) throw new Error("Use complete exports for both periods.");
      const diff=report.comparison=parser.compare(report,prev)!;
      put("bill-change","Previous "+dollars(diff.previousUSD)+" · change "+dollars(diff.changeUSD)+
        (diff.percent===null?"":" ("+diff.percent.toFixed(1)+"%)")+". Totals are for the supplied files.");
      track("bill_audit_compared",sample);
    } catch(e) {
      if(!signal.aborted&&id===comparing)put("bill-change",e instanceof Error?e.message:"Comparison unavailable.");
    }
  },{signal});
  get("bill-download").addEventListener("click",()=>{
    if(!report)return;
    const anchor=document.createElement("a");
    anchor.href=URL.createObjectURL(new Blob([JSON.stringify({sample,...report},null,2)],{type:"application/json"}));
    anchor.download=sample?"sample-report.json":"bill-report.json";
    anchor.click();
    setTimeout(()=>URL.revokeObjectURL(anchor.href),10000);
    track("bill_audit_report_saved",sample);
  },{signal});
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    const button=form.querySelector("button")!;
    if(!report||requested||button.disabled)return;
    button.disabled=true;
    const fromSample=sample;
    track("bill_audit_review_started",fromSample);
    put("audit-response","Sending request…");
    try {
      const res=await fetch("/api/bill-review",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({email:input("audit-email").value,spend:input("audit-spend").value,
          goal:input("audit-goal").value,source:fromSample?"sample":"file",consent:true})});
      const accepted=res.ok && (await res.json()).accepted;
      if(signal.aborted) return;
      if(accepted) {
        requested=true;
        form.reset();form.hidden=true;
        put("audit-response","Request received. We may contact you about this review. Your report remains on your device.");
        get("audit-response").focus();
        track("bill_audit_review_requested",fromSample);
        track("generate_lead",fromSample);
      } else {
        track("bill_audit_review_error",fromSample);
        put("audit-response",res.status===429?"Please retry in one minute.":"Check your email and selections, then try again.");
      }
    } catch {
      if(!signal.aborted) {
        track("bill_audit_review_error",fromSample);
        put("audit-response","Could not confirm the request. Please retry.");
      }
    }
    finally {button.disabled=false;}
  },{signal});
  return ()=>ctl.abort();
}
