"""Atomic, fail-closed reservations against the production D1 database."""
import argparse
import base64
from datetime import datetime
import hashlib
import json
from pathlib import Path
import re
import subprocess
from zoneinfo import ZoneInfo
import zlib

ROOT = Path(__file__).resolve().parents[2]
WRANGLER = ROOT / "node_modules/wrangler/bin/wrangler.js"
LIMIT_CENTS = 1000
# Deliberately over-reserve. Never release money after errors, timeouts or retries.
PRICES = {"serp": 2, "overview": 10}
ENDPOINTS = {"serp": "/v3/serp/google/organic/live/advanced",
             "overview": "/v3/dataforseo_labs/google/keyword_overview/live"}


def d1(sql):
    result = subprocess.run(["node", str(WRANGLER), "d1", "execute", "llm-margin",
                             "--remote", "--json", "--command", sql],
                            cwd=ROOT, text=True, encoding="utf-8", capture_output=True, timeout=75)
    if result.returncode:
        raise RuntimeError("D1 unavailable. Check Wrangler login. Do not issue paid requests.")
    rows = json.loads(result.stdout)
    if len(rows) != 1 or not rows[0]["success"]:
        raise RuntimeError("D1 statement failed")
    return rows[0]["results"]


def load():
    row, = d1("SELECT revision,payload FROM seo_state WHERE name='editor'")
    state = {} if row["payload"] == "{}" else json.loads(zlib.decompress(base64.b64decode(row["payload"])))
    return row["revision"], state


def save(revision, state):
    data = base64.b64encode(zlib.compress(json.dumps(state, separators=(",", ":")).encode())).decode()
    if len(data) > 28500:
        raise ValueError("Trim the oldest completed SEO history before saving")
    changed = d1(f"UPDATE seo_state SET revision=revision+1,payload='{data}' "
                 f"WHERE name='editor' AND revision={int(revision)} RETURNING revision")
    if not changed:
        raise RuntimeError("Concurrent SEO state update. Reload before continuing.")
    return changed[0]["revision"]


def reserve(kind, terms, device="desktop", *, day, execute):
    terms = list(dict.fromkeys(" ".join(term.lower().split()) for term in terms))
    if not terms or any(not re.fullmatch(r"[\w $?.'-]{2,140}", term) for term in terms):
        raise ValueError("Use plain search terms without search operators")
    task = {"location_code": 2840, "language_code": "en"}
    if kind == "serp" and len(terms) == 1 and device in {"mobile", "desktop"}:
        task.update(keyword=terms[0], depth=10, device=device, load_async_ai_overview=True)
    elif kind == "overview" and day.weekday() == 0 and len(terms) <= 10:
        task.update(keywords=terms, include_serp_info=False)
    else:
        raise ValueError("One SERP per call. Only a single batch of up to ten terms on Mondays.")
    key = hashlib.sha256(json.dumps(task, sort_keys=True).encode()).hexdigest()
    amount = PRICES[kind]
    month = day.strftime("%Y-%m")
    cap = 10 if kind == "serp" else 1
    # One database statement serializes races across machines, including a duplicate retry.
    rows = execute(f"""INSERT OR IGNORE INTO seo_spend(day, request, kind, cents)
        SELECT '{day}', '{key}', '{kind}', {amount}
        WHERE (SELECT COALESCE(SUM(cents),0) FROM seo_spend WHERE substr(day,1,7)='{month}')
                + {amount} <= {LIMIT_CENTS}
          AND (SELECT COUNT(*) FROM seo_spend WHERE day='{day}' AND kind='{kind}') < {cap}
        RETURNING request""")
    if not rows or rows[0]["request"] != key:
        raise RuntimeError("Budget hold, duplicate or daily limit. Use free evidence only.")
    return {"request": {"method": "POST", "path": ENDPOINTS[kind], "data": [task], "noAiMode": True},
            "reserved_cents": amount, "receipt": key, "day": str(day)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("kind", choices=["status", *PRICES])
    parser.add_argument("terms", nargs="*")
    parser.add_argument("--device", default="desktop")
    args = parser.parse_args()
    now = datetime.now(ZoneInfo("America/New_York"))
    if args.kind == "status":
        result = d1("SELECT kind,COUNT(*) AS entries,SUM(cents) AS reserved_cents FROM seo_spend "
                    f"WHERE substr(day,1,7)='{now:%Y-%m}' GROUP BY kind")
        print(json.dumps({"month": str(now.date())[:7], "limit_cents": LIMIT_CENTS, "entries": result,
                          "remaining_cents": LIMIT_CENTS - sum(r["reserved_cents"] for r in result)}))
    else:
        if now.hour == 23:
            raise SystemExit("No reservations near the date boundary")
        print(json.dumps(reserve(args.kind, args.terms, args.device, day=now.date(), execute=d1)))
