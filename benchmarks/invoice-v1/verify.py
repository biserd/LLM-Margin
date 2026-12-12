"""Validate both recorded runs against the deterministic cases and recompute metrics."""
from pathlib import Path
import json, math, random, sys
from run import HERE, dataset, summarize, MODELS, PROMPT, OPTIONS, FLAGS, sha256

def verify(path, followup):
    data = json.loads(path.read_text())
    assert data["models"] == MODELS
    assert data["runnerSha256"] == sha256((HERE/"run.py").read_bytes().replace(b"\r\n",b"\n")).hexdigest()
    assert data["cases"] == dataset()
    expected = PROMPT.replace("Example: Total 30.00, Paid 10.00, Due 20.00 -> 20.00\n", "") if followup else PROMPT
    assert data["prompt"] == expected and data["options"] == OPTIONS and data["flags"] == FLAGS
    assert [(r["model"], r["pass"]) for r in data["runs"]] == [("qwen",1),("smol",1),("smol",2),("qwen",2)]
    for run in data["runs"]:
        cases = dataset()
        random.Random(127+run["pass"]).shuffle(cases)
        for row, sample in zip(cases, run["samples"], strict=True):
            assert sample["id"] == row["id"]
            assert sample["correct"] == (row["expected"] == sample["answer"])
            assert math.isfinite(sample["ms"]) and sample["ms"] > 0
            assert sample["outputTokens"] > 0 and sample["promptTokens"] > 0
    for m in MODELS:
        stats = summarize([s for r in data["runs"] if r["model"] == m["id"] for s in r["samples"]])
        assert data["summary"][m["id"]] == stats
        print(path.name, m["name"], stats["correct"], "/", stats["n"], "verified")

if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run without -O to enable assertions")
    a,b = sys.argv[1:] or [HERE/"results.json", HERE/"no-example.json"]
    verify(Path(a),False)
    verify(Path(b),True)
