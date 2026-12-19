import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import puppeteer from "puppeteer";
import {AxePuppeteer} from "@axe-core/puppeteer";

const base=process.env.TEST_BASE_URL||"http://localhost:8788";
const live=base==="https://llmmargin.com";
assert.ok(live || ["localhost","127.0.0.1"].includes(new URL(base).hostname));
for(const name of ["bill-audit.mjs","sample-bill.csv","invoice-results.json","invoice-no-example.json","invoice-agreement.csv","invoice-agreement.json"]) {
  const response=await fetch(base+"/"+name);
  assert.equal(response.status,200);
  const normalize=text=>text.replace(/\r\n/g,"\n");
  assert.equal(normalize(await response.text()),normalize(await readFile(new URL("../dist/public/"+name,import.meta.url),"utf8")),name);
}
const browser=await puppeteer.launch({headless:true,executablePath:process.env.PUPPETEER_EXECUTABLE_PATH||"C:/Program Files/Google/Chrome/Application/chrome.exe"});
try {
  const page=await browser.newPage();
  const errors=[],traffic=[],posts=[];
  await page.setRequestInterception(true);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",req=>{
    traffic.push(req.url()+" "+(req.postData()??""));
    if(new URL(req.url()).origin!==base)return req.abort();
    if(req.method()==="POST"){
      posts.push(req.postData());
      // A declined request must allow recovery, and no synthetic lead may reach production.
      if (req.url() !== base+"/api/bill-review") return req.abort();
      if (posts.length===1) return req.respond({status:429,contentType:"application/json",body:"{}"});
      if (live) return req.respond({status:202,contentType:"application/json",body:'{"accepted":true}'});
    }
    return req.continue();
  });
  await page.setViewport({width:390,height:880});
  const content=id=>page.$eval("#"+id,el=>el.textContent);
  const file=(id,body)=>page.$eval("#"+id,(el,text)=>{
    const data=new DataTransfer();
    data.items.add(new File([text],"private-local-data.csv",{type:"text/csv"}));
    el.files=data.files;
    el.dispatchEvent(new Event("change"));
  },body);
  const expectEvents=async (names, source)=>{
    const events=await page.evaluate(()=>Array.from(window.dataLayer || [], a=>Array.from(a))
      .filter(([type,,p])=>type==="event" && p?.product==="bill_audit"));
    assert.deepEqual(events.map(([,name])=>name),names);
    for (const [,,params] of events) assert.deepEqual(params,{
      product:"bill_audit",entry_point:source,page_location:base+"/"
    });
  };
  const checkWidth=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const axe=async()=>assert.deepEqual((await new AxePuppeteer(page).analyze()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]),[]);
  await page.goto(base,{waitUntil:"load"});
  const start=Date.now();
  await page.click("#bill-example");
  await page.waitForFunction(()=>!document.getElementById("bill-result").hidden,{timeout:8000});
  console.log("Sample click to report (ms)",Date.now()-start);
  assert.match(await content("bill-notes"),/80.00/);
  await expectEvents(["bill_sample_started","bill_sample_completed"],"sample");
  await page.click("#bill-timeout");
  assert.equal(await content("bill-adjusted"),"$1,160.00");
  await page.click("#bill-repeat");
  assert.equal(await content("bill-adjusted"),"$1,140.00");
  assert.equal(await content("bill-total"),"$1,240.00");
  assert.equal(posts.length,0);
  await checkWidth();
  await axe();
  await page.screenshot({path:"tests/screenshots/audit-mobile.png",fullPage:true});
  await page.setViewport({width:1440,height:960});
  await page.goto(base,{waitUntil:"load"});
  await page.screenshot({path:"tests/screenshots/audit-home.png"});
  await file("bill-file","model,cost_usd,request_id,secret\nprivate-local-data,9.25,111,private-local-prompt");
  await page.waitForFunction(()=>document.getElementById("bill-total").textContent==="$9.25");
  assert.match(await content("bill-chart"),/private-local-data/);
  await file("bill-previous","cost_usd\n10");
  await page.waitForFunction(()=>document.getElementById("bill-change").textContent.includes("-7.5%"));
  await checkWidth();
  await page.click("#bill-clear");
  assert.ok(!(await page.content()).includes("private-local-data"));
  await file("bill-file","model,cost,currency\nsecret,75,EUR");
  await page.waitForFunction(()=>document.getElementById("bill-error").textContent.includes("USD"));
  assert.ok(await page.$eval("#bill-result",el=>el.hidden));
  await file("bill-file","model,cost_usd\nprivate-local-data,5");
  await page.waitForFunction(()=>!document.getElementById("bill-result").hidden);
  assert.equal(posts.length,0);
  assert.ok(await page.$eval("#bill-scenario",el=>el.hidden));
  const sequence=["bill_audit_started","bill_audit_completed","bill_audit_compared",
    "bill_audit_started","bill_audit_error","bill_audit_started","bill_audit_completed"];
  await expectEvents(sequence,"file");
  {
    await page.type("#audit-email","test@example.invalid");
    await page.select("#audit-spend","1k-5k");
    await page.click("#audit-contact button");
    await page.waitForFunction(()=>document.getElementById("audit-response").textContent.includes("retry"));
    sequence.push("bill_audit_review_started","bill_audit_review_error");
    await expectEvents(sequence,"file");
    await page.click("#audit-contact button");
    await page.waitForFunction(()=>document.getElementById("audit-contact").hidden,{timeout:8000});
    assert.equal(posts.length,2);
    for (const post of posts) assert.deepEqual(JSON.parse(post),{email:"test@example.invalid",spend:"1k-5k",goal:"charges",source:"file",consent:true});
    await expectEvents([...sequence,"bill_audit_review_started","bill_audit_review_requested","generate_lead"],"file");
  }
  assert.equal(traffic.some(t=>t.includes("private-local-")),false);
  await page.goto(base+"/benchmarks",{waitUntil:"networkidle2"});
  await page.waitForSelector("article h1");
  const body=await page.$eval("main",el=>el.textContent);
  for(const value of ["20/48","30/48","10/48","6/48","8 correct","40 for review","$101.21"])assert.ok(body.includes(value),value);
  await checkWidth();
  await page.setViewport({width:390,height:890});
  await checkWidth();
  await axe();
  await page.screenshot({path:"tests/screenshots/benchmark-mobile.png"});
  assert.deepEqual(errors,[]);
  console.log("Verified assets, sample, local file privacy, comparison, clear, invalid currency, recovery, benchmark totals, mobile layout, accessibility and "+(live?"live UI with locally intercepted submissions and GA4 queue assertions":"isolated follow-up submission"));
} finally { await browser.close(); }
