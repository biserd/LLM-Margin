"""Run on Python 3.11+ with only the standard library and an existing llama-server."""
from pathlib import Path
from datetime import datetime, timezone
from hashlib import sha256, file_digest
import argparse, json, math, os, platform, random, statistics, subprocess, time
from urllib.request import Request, urlopen

HERE = Path(__file__).resolve().parent
MODELS = json.loads((HERE / "models.json").read_text())
FLAGS = ["--host","127.0.0.1","--threads","4","--threads-batch","4","--parallel","1",
         "--ctx-size","1024","--n-gpu-layers","0","--no-cache-prompt","--cache-ram","0","--no-webui"]
PROMPT = ("Read this invoice. Extract the final unpaid balance in USD, after payments. "
          "Return the printed amount due with exactly two decimal places. "
          "Example: Total 30.00, Paid 10.00, Due 20.00 -> 20.00\nInvoice:\n")
OPTIONS = {"temperature":0, "seed":42, "max_tokens":16, "cache_prompt":False,
           "grammar":'root ::= [0-9]+ "." [0-9] [0-9]'}

def amount(n):
    return f"{n // 100}.{n % 100:02d}"

def dataset():
    rows = []
    for i, cents in enumerate([1299,8417,16905,27342,50880,37762,9213,74506]):
        sub = cents + i * 41
        tax = (sub * 7 + 50) // 100
        total = sub + tax
        paid = total if i in (1,6) else 517 + i * 89
        due = amount(total-paid)
        summary = f"Subtotal {amount(sub)} | Tax {amount(tax)} | Invoice total {amount(total)}"
        payment = f"Payment received {amount(paid)}"
        for category,text,answer in [
            ("standard", f"Ref {100+i}\n{summary}\nAmount due USD {amount(total)}", amount(total)),
            ("payment", f"Ref {200+i}\n{summary}\n{payment}\nUnpaid balance USD {due}", due),
            ("reordered", f"Ref {300+i} | Pay now USD {due}\n{payment}\n{summary}\nOrder ID {8740+i}", due)]:
            rows.append({"id":category+"-"+str(i+1), "group":category, "invoice":text, "expected":answer})
    return rows

def request(url, row):
    payload = {**OPTIONS, "model":"test", "messages":[{"role":"user","content":PROMPT+row["invoice"]}]}
    req = Request(url+"/v1/chat/completions", json.dumps(payload).encode(), {"Content-Type":"application/json"})
    start = time.perf_counter()
    with urlopen(req, timeout=120) as resp:
        obj = json.load(resp)
    elapsed = time.perf_counter() - start
    answer = obj["choices"][0]["message"]["content"].strip()
    return {"id":row["id"], "answer":answer, "correct":answer==row["expected"],
            "ms":round(elapsed*1000,3), "promptTokens":obj["usage"]["prompt_tokens"],
            "outputTokens":obj["usage"]["completion_tokens"]}

def summarize(samples):
    lat = sorted(x["ms"] for x in samples)
    seconds = sum(lat)/1000
    correct = sum(x["correct"] for x in samples)
    return {"correct":correct, "n":len(samples), "p50":round(statistics.median(lat),1),
            "p95":round(lat[math.ceil(.95*len(lat))-1],1),
            "seconds":round(seconds,3), "outputTokensPerSecond":round(sum(x["outputTokens"] for x in samples)/seconds,2),
            "secondsPerCorrect":round(seconds/correct,3) if correct else None}

def run(args, model, rep):
    path = args.weights / model["file"]
    with path.open("rb") as f:
        assert_hash = file_digest(f, "sha256").hexdigest()
    if assert_hash != model["sha256"]:
        raise ValueError("Wrong model checksum for " + model["name"])
    url = "http://127.0.0.1:" + str(args.port)
    cmd = [str(args.server.resolve()), "-m", str(path), "--port", str(args.port), "--alias","test", *FLAGS]
    with open(args.out.with_suffix(".log"), "ab") as log:
        proc = subprocess.Popen(cmd, stdout=log, stderr=subprocess.STDOUT,
                                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        try:
            for _ in range(180):
                if proc.poll() is not None:
                    raise RuntimeError("llama-server exited. See local log.")
                try:
                    with urlopen(url+"/health",timeout=1) as resp:
                        if resp.status == 200:
                            break
                except OSError:
                    pass
                time.sleep(.5)
            else:
                raise TimeoutError("Server not ready")
            request(url, {"id":"warmup","invoice":"Ref 77. Total 10.00. Due USD 10.00","expected":"10.00"})
            rows = dataset()
            random.Random(127+rep).shuffle(rows)
            samples = [request(url,r) for r in rows]
            print(model["name"],rep,summarize(samples),flush=True)
            return {"model":model["id"],"pass":rep,"samples":samples}
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--server",type=Path,required=True)
    parser.add_argument("--weights",type=Path,required=True)
    parser.add_argument("--cpu",required=True)
    parser.add_argument("--port",type=int,default=18433)
    parser.add_argument("--out",type=Path,default=Path("replication.json"))
    args = parser.parse_args()
    version = subprocess.run([str(args.server.resolve()),"--version"],capture_output=True,text=True)
    build = next((s for s in (version.stdout+version.stderr).splitlines() if "version:" in s),"unreported")
    result = {"startedUtc":datetime.now(timezone.utc).isoformat(),"version":build,"cpu":args.cpu,
              "platform":platform.system()+" "+platform.release(),"python":platform.python_version(),
              "runnerSha256":sha256(Path(__file__).read_bytes().replace(b"\r\n",b"\n")).hexdigest(),
              "flags":FLAGS,"options":OPTIONS,"prompt":PROMPT,"models":MODELS,"cases":dataset(),"runs":[]}
    for rep in (1,2):
        for m in (MODELS if rep==1 else list(reversed(MODELS))):
            result["runs"].append(run(args,m,rep))
            args.out.write_text(json.dumps(result,indent=2)+"\n")
    result["summary"] = {m["id"]:summarize([x for r in result["runs"] if r["model"]==m["id"] for x in r["samples"]]) for m in MODELS}
    args.out.write_text(json.dumps(result,indent=2)+"\n")
if __name__ == "__main__":
    main()
