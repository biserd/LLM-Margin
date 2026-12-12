import assert from "node:assert/strict";
import puppeteer from "puppeteer";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const base = process.env.TEST_BASE_URL || "http://localhost:8788";
const live = base === "https://llmmargin.com";
assert.ok(live || ["localhost","127.0.0.1"].includes(new URL(base).hostname));
const cli = await fetch(base + "/inference-cost.mjs");
assert.equal(cli.status,200);
const hash = data => createHash("sha256").update(data).digest("hex");
assert.equal(hash(Buffer.from(await cli.arrayBuffer())),hash(await readFile(new URL("../dist/public/inference-cost.mjs",import.meta.url))));
const browser = await puppeteer.launch({headless:true,executablePath:process.env.PUPPETEER_EXECUTABLE_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe"});
try {
  const page = await browser.newPage();
  const errors = [], posts = [];
  page.on("pageerror",e=>errors.push(e.message));
  await page.setRequestInterception(true);
  page.on("request",req=>{
    const url = new URL(req.url());
    if(url.origin !== base) return req.abort();
    if(req.method() === "POST") {
      posts.push(req.postData());
      if(live) return req.abort();
    }
    return req.continue();
  });
  await page.setViewport({width:390,height:860});
  const content = id => page.$eval("#"+id,el=>el.textContent);
  await page.goto(base+"/",{waitUntil:"load"});
  assert.match(await content("verdict"),/437.50/);
  assert.equal(await content("mobile-estimate"), await content("verdict"));
  await page.$eval("#tps", el=>{el.value="10";el.dispatchEvent(new Event("input"));});
  assert.match(await content("verdict"),/^API saves/);
  assert.equal(await content("mobile-estimate"), await content("verdict"));
  assert.match(await content("threshold"),/No savings/);
  await page.click("#reset-estimate");
  await page.click("#calculator summary");
  await page.$eval("#benchmark",el=>{
    const file = new File([JSON.stringify({completed:100,failed:0,output_throughput:50,generated_texts:["private-local-sample"]})],"test.json");
    const data = new DataTransfer();
    data.items.add(file);
    el.files=data.files;
    el.dispatchEvent(new Event("change"));
  });
  await page.waitForFunction(()=>document.querySelector("#tps").value==="50");
  assert.match(await content("verdict"),/Hybrid/);
  assert.equal(posts.length,0);
  await page.goto(base+"/compare/deepseek-r1-vs-deepseek-v3",{waitUntil:"networkidle2"});
  const link = 'main a[href*="inputRate="]';
  await page.waitForSelector(link,{timeout:12000});
  const rate = new URL(await page.$eval(link,el=>el.href)).hash;
  await Promise.all([page.waitForNavigation({waitUntil:"load"}),page.click(link)]);
  assert.equal(await page.$eval("#inputRate",el=>el.value),new URLSearchParams(rate.slice(1)).get("inputRate"));
  assert.match(await content("assumption"),/API rates applied/);
  if(!live){
    await page.type("#pilot-email","test@example.invalid");
    await page.select("#pilot-spend","1k-5k");
    await page.click("#pilot-form button");
    await page.waitForFunction(()=>document.querySelector("#pilot-form").hidden,{timeout:8000});
    assert.equal(posts.length,1);
    assert.deepEqual(JSON.parse(posts[0]),{email:"test@example.invalid",spend:"1k-5k",source:"compare",consent:true,offer:"weekly-99-v1"});
  }
  assert.deepEqual(errors,[]);
  console.log("Verified CLI hash, capacity, benchmark privacy, rate handoff and " + (live?"read-only live UI":"local D1 request"));
} finally { await browser.close(); }
