"""Re-score recorded model pairs. No model download, network or API key."""
import argparse
import csv
import io
import json
from verify import HERE, verify


def replay():
    stream = io.StringIO()
    writer = csv.writer(stream, lineterminator="\n")
    writer.writerow(["prompt", "pass", "case_id", "expected_usd", "qwen_usd",
                     "smol_usd", "decision", "serial_ms"])
    summary = []
    for filename, prompt in [("results", "example"), ("no-example", "plain")]:
        path = HERE / (filename + ".json")
        verify(path, prompt == "plain")
        data = json.loads(path.read_text())
        by_key = {(r["model"], r["pass"], s["id"]): s
                  for r in data["runs"] for s in r["samples"]}
        counts = dict(correct=0, wrong=0, review=0)
        serial = 0
        for sequence in (1, 2):
            for case in data["cases"]:
                a, b = [by_key[(model, sequence, case["id"])] for model in ("qwen", "smol")]
                # Only the scorer sees the label. Compare literal two-decimal strings.
                decision = "review"
                if a["answer"] == b["answer"]:
                    decision = "correct" if a["answer"] == case["expected"] else "wrong"
                ms = a["ms"] + b["ms"]
                serial += ms
                counts[decision] += 1
                writer.writerow([prompt, sequence, case["id"], case["expected"],
                                 a["answer"], b["answer"], decision, round(ms, 3)])
        total = sum(counts.values())
        summary.append(dict(prompt=prompt, total=total, **counts,
                            meanPairSeconds=round(serial / total / 1000, 3)))
    return {"agreement.csv": stream.getvalue(),
            "agreement.json": json.dumps(summary, indent=2) + "\n"}


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Verification requires assertions")
    parser = argparse.ArgumentParser()
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    for name, text in replay().items():
        path = HERE / name
        if args.write:
            path.write_text(text, encoding="utf-8", newline="\n")
        elif path.read_text(encoding="utf-8") != text:
            raise SystemExit("Stale benchmark artifact: " + name)
