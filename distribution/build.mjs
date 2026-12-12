// Regenerate the distributable package and the importable n8n workflow.
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const dir = fileURLToPath(new URL(".", import.meta.url));
const assets = join(dir,"../artifacts/tokencalc/public");
const pkg = join(dir,"../.seo-work/bill-package");
mkdirSync(pkg,{recursive:true});
const source = readFileSync(join(assets,"bill-audit.mjs"),"utf8").replaceAll("\r\n","\n");
for (const name of ["bill-audit.mjs","sample-bill.csv"]) copyFileSync(join(assets,name),join(pkg,name));
copyFileSync(join(dir,"bin.mjs"),join(pkg,"bin.mjs"));
copyFileSync(join(dir,"README.md"),join(pkg,"README.md"));
const repo = "https://github.com/biserd/LLM-Margin";
const manifest = {name:"@biserd/llm-margin", version:"1.0.0",type:"module",license:"MIT",engines:{node:">=22"},
  bin:{"llm-margin":"bin.mjs"}, exports:"./bill-audit.mjs",
  files:["bin.mjs","bill-audit.mjs","sample-bill.csv","README.md"], homepage:"https://llmmargin.com/",
  repository:{type:"git",url:"git+"+repo+".git"},description:"Analyze local AI bills and enforce a USD budget offline"};
writeFileSync(join(pkg,"package.json"),JSON.stringify(manifest,null,2)+"\n");
if (!source.includes("async function cli()")) throw Error("Check the analyzer boundary");
const engine = source.split("async function cli()")[0].replaceAll("export ","")
  .replace("new TextEncoder().encode(text).length",'Buffer.byteLength(text, "utf8")');
if (/\bimport\s*\(|\bprocess\./.test(engine)) throw Error("Unexpected host dependencies");
const sample = readFileSync(join(assets,"sample-bill.csv"),"utf8").trim().split(/\r?\n/);
const keys=sample.shift().split(",");
const charges=sample.map(line=>Object.fromEntries(line.split(",").map((v,i)=>[keys[i],v])));
const nodes=[];
function node(name, type, typeVersion, position, parameters) {
  nodes.push({id:"881a37aa-3591-44d6-9983-7b681268b8a"+nodes.length,name,type:"n8n-nodes-base."+type,typeVersion,position,parameters});
}
node("Run sample","manualTrigger",1,[0,0],{});
node("Set charges and budget","set",3.4,[220,0],{mode:"raw",jsonOutput:JSON.stringify({budget:1200,charges},null,2),options:{}});
node("Audit USD charges","code",2,[460,0],{mode:"runOnceForAllItems",jsCode:engine+
  '\nconst items = $input.all();\nif (items.length !== 1) throw new Error("Provide one object with a budget and all charges.");\n'+
  'const { budget, charges } = items[0].json;\nif (typeof budget !== "number") throw new Error("Set a numeric USD budget.");\n'+
  'const result = analyze(JSON.stringify(charges), { budget });\nreturn [{ json: { ...result, overBudget: result.budgetDifferenceUSD > 0 } }];'});
node("Over budget","if",2.2,[710,0],{conditions:{options:{caseSensitive:true,leftValue:"",typeValidation:"strict",version:2},conditions:[{id:"80d2923c-0aa2-4684-88b8-67f802a5289c",leftValue:"={{ $json.overBudget }}",rightValue:"",operator:{type:"boolean",operation:"true",singleValue:true}}],combinator:"and"},options:{}});
node("Instructions","stickyNote",1,[-30,-265],{width:970,height:220,content:"## Audit a complete AI bill\nRun the synthetic sample. Expect $1,240 after credits, $40 over budget. Replace the sample with one numeric USD budget and an array of charge records. Include cost_usd and optional model, request_id, date and status.\n\nAttach your own alert to the true branch. This workflow sends nothing externally. n8n may retain inputs and results in execution history. Remove credentials, prompts and private fields first. [Formats and limits](https://github.com/biserd/LLM-Margin/blob/main/docs/bill-audit.md)"});
const connections={};
for(let i=0;i<3;i++)connections[nodes[i].name]={main:[[{node:nodes[i+1].name,type:"main",index:0}]]};
const workflow={name:"Audit AI charges and flag budget overruns",nodes,connections,settings:{executionOrder:"v1",saveDataSuccessExecution:"none",saveDataErrorExecution:"none",saveManualExecutions:false},active:false};
writeFileSync(join(dir,"n8n-bill-audit.json"), JSON.stringify(workflow,null,2)+"\n");
