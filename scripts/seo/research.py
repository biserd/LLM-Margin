"""Collect evidence before the editor starts, with credentials scoped to this step."""

import base64
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
import json
import os
from pathlib import Path
import re
from shutil import which
import subprocess
import tempfile
from urllib.parse import quote, urlencode, urlsplit
from zoneinfo import ZoneInfo

from seo_site import HISTORY, ORIGIN, ROOT, WORK, audit, load_history, read, request, site_url, write


GSC_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly"
GA_SCOPE = "https://www.googleapis.com/auth/analytics.readonly"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"


def api(url, payload=None, token=None, form=False):
    headers = {"Accept": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    body = None
    if payload is not None:
        body = (urlencode(payload) if form else json.dumps(payload)).encode()
        headers["Content-Type"] = "application/x-www-form-urlencoded" if form else "application/json"
    status, _, text = request(url, headers=headers, data=body)
    if status != 200:
        raise ValueError(f"{urlsplit(url).hostname} HTTP {status}")
    result = json.loads(text)
    if not isinstance(result, dict) or result.get("error"):
        raise ValueError(f"{urlsplit(url).hostname} returned an API error")
    return result


def encoded(value):
    return base64.urlsafe_b64encode(value).rstrip(b"=")


def openssl_executable():
    if executable := which("openssl"):
        return executable
    if os.name == "nt" and (git := which("git")):
        bundled = Path(git).resolve().parents[1] / "usr" / "bin" / "openssl.exe"
        if bundled.is_file():
            return str(bundled)
    raise FileNotFoundError("OpenSSL is required to authorize the Google service account")


def google_token(service_account, scope):
    now = int(datetime.now(timezone.utc).timestamp())
    claims = {"iss": service_account["client_email"], "scope": scope, "aud": GOOGLE_TOKEN_URL,
              "iat": now, "exp": now + 3600}
    message = encoded(b'{"alg":"RS256","typ":"JWT"}') + b"." + encoded(json.dumps(claims).encode())
    with tempfile.TemporaryDirectory() as directory:
        key = os.path.join(directory, "key.pem")
        with open(key, "w", encoding="utf-8") as file:
            file.write(service_account["private_key"])
        result = subprocess.run([openssl_executable(), "dgst", "-sha256", "-sign", key], input=message,
                                capture_output=True, check=True, timeout=15)
    assertion = (message + b"." + encoded(result.stdout)).decode()
    return api(GOOGLE_TOKEN_URL, {
        "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer", "assertion": assertion,
    }, form=True)["access_token"]


def metrics(row):
    return {key: row[key] for key in ("clicks", "impressions", "ctr", "position")} if row else {
        "clicks": 0, "impressions": 0, "ctr": None, "position": None,
    }


# Only standalone calculator copy can be updated by the editorial publisher.
CALCULATORS = {ORIGIN + path for path in (
    "/margin-calculator", "/tools/ai-credits-pricing-calculator", "/budget-planner", "/cost-per-user"
)}


def candidates(queries, rows, page_rows, pending):
    pending_urls = {item["url"] for item in pending if item["kind"] in {"title", "blog"}}
    refresh = sorted(
        (row for row in queries if (row["url"].startswith(ORIGIN + "/blog/") or row["url"] in CALCULATORS)
         and row["url"] not in pending_urls
         and 8 <= row["position"] <= 20 and row["impressions"] >= 30),
        key=lambda row: (row["url"] not in CALCULATORS, -row["impressions"], row["position"]),
    )
    top_queries = {}
    for row in sorted(queries, key=lambda item: -item["impressions"]):
        top_queries.setdefault(row["url"], row["query"])
    title = []
    for row in rows:
        url, device = row["keys"]
        if (url in pending_urls or url not in top_queries or url not in page_rows
                or row["impressions"] < 100 or row["position"] > 20):
            continue
        peers = [peer for peer in rows if peer["keys"] != row["keys"] and peer["keys"][1] == device
                 and int((peer["position"] - 1) / 2) == int((row["position"] - 1) / 2)]
        impressions = sum(peer["impressions"] for peer in peers)
        if len(peers) < 5 or impressions < 500:
            continue
        benchmark = sum(peer["clicks"] for peer in peers) / impressions
        if benchmark > 0 and row["ctr"] < 0.7 * benchmark and benchmark - row["ctr"] >= 0.003:
            title.append({"url": url, "query": top_queries[url], "device": device, **metrics(row),
                          "baseline_page": page_rows[url], "peer_ctr": benchmark,
                          "peer_count": len(peers), "peer_impressions": impressions,
                          "estimated_click_gap": (benchmark - row["ctr"]) * row["impressions"]})
    title.sort(key=lambda row: -row["estimated_click_gap"])

    return refresh, title


def gsc(token, property_id, pages, pending):
    endpoint = "https://www.googleapis.com/webmasters/v3/sites/" + quote(property_id, safe="") + "/searchAnalytics/query"

    def search(start, end, dimensions=(), state="final", filters=()):
        payload = {"startDate": str(start), "endDate": str(end), "dimensions": list(dimensions),
                   "type": "web", "dataState": state, "rowLimit": 25000}
        if filters:
            payload["dimensionFilterGroups"] = [{"filters": [
                {"dimension": dimension, "operator": "equals", "expression": value}
                for dimension, value in filters
            ]}]
        return api(endpoint, payload, token)

    yesterday = datetime.now(ZoneInfo("America/Los_Angeles")).date() - timedelta(days=1)
    recent = search(yesterday - timedelta(days=14), yesterday, ["date"], "all")
    cutoff = recent.get("metadata", {}).get("first_incomplete_date")
    if cutoff:
        end = min(yesterday, date.fromisoformat(cutoff) - timedelta(days=1))
    else:
        final = search(yesterday - timedelta(days=14), yesterday, ["date"]).get("rows", [])
        if not final:
            raise ValueError("Search Console returned no recent finalized days")
        end = max(date.fromisoformat(row["keys"][0]) for row in final)
    start = end - timedelta(days=27)
    combined = []
    for offset in range(0, 50000, 25000):
        payload = {"startDate": str(start), "endDate": str(end), "dimensions": ["page", "query"],
                   "type": "web", "dataState": "final", "rowLimit": 25000, "startRow": offset}
        batch = api(endpoint, payload, token).get("rows", [])
        combined.extend(batch)
        if len(batch) < 25000:
            break
    queries = [{"url": row["keys"][0], "query": row["keys"][1], **metrics(row)} for row in combined
               if row["keys"][0] in pages]
    rows = [row for row in search(start, end, ["page", "device"]).get("rows", [])
            if row["keys"][0] in pages and row["impressions"] >= 20]
    page_rows = {row["keys"][0]: metrics(row) for row in search(start, end, ["page"]).get("rows", [])}
    blog, title = candidates(queries, rows, page_rows, pending)

    def measure(item):
        first = date.fromisoformat(item["published_pacific"]) + timedelta(days=1)
        last = first + timedelta(days=27)
        if last > end:
            return None
        filters = [("page", item["url"])]
        if item["kind"] == "blog":
            filters.append(("query", item["query"]))
        if item["kind"] == "title":
            filters.append(("device", item["device"]))
        result = search(first, last, filters=filters).get("rows", [])
        return {**item, "after_window": [str(first), str(last)], "after": metrics(result[0] if result else None)}

    measured = [result for item in pending if (result := measure(item))]
    by_page_query = {(row["url"], row["query"]): row for row in queries}
    progress = []
    for item in pending:
        if item["kind"] == "blog":
            row = by_page_query.get((item["url"], item["query"]))
            progress.append({"url": item["url"], "query": item["query"], "target_position": 3,
                             "window": [str(start), str(end)], "current": metrics(row),
                             "full_post_release_window": start > date.fromisoformat(item["published_pacific"])})
    return {"status": "checked", "property": property_id, "window": [str(start), str(end)],
            "blog_candidates": blog[:10], "title_candidates": title[:10], "measurements": measured,
            "blog_position_progress": progress,
            "pages": page_rows, "devices": rows, "queries": sorted(queries, key=lambda row: -row["impressions"])[:3000]}


def unchecked(reason):
    return {"status": "unchecked", "reason": reason}


def check(source, action):
    try:
        return action()
    except (ValueError, KeyError, TypeError, IndexError, OSError, subprocess.SubprocessError) as error:
        # Provider errors must not echo credentials, request bodies, or provider-supplied text.
        message = str(error)
        safe_errors = {
            "Search Console returned no recent finalized days",
            "OpenSSL is required to authorize the Google service account",
        }
        safe = message if message in safe_errors or re.fullmatch(r"[a-z.]+ HTTP \d+", message) else type(error).__name__
        return unchecked(f"{source}: {safe}")


def index_status(url, token, property_id):
    result = api("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",
                 {"inspectionUrl": url, "siteUrl": property_id}, token)["inspectionResult"]["indexStatusResult"]
    return {key: result.get(key) for key in ("verdict", "coverageState", "robotsTxtState",
                                            "indexingState", "googleCanonical", "lastCrawlTime")}


def analytics(service_account, property_id):
    if not property_id.isdecimal():
        raise ValueError("Expected a numeric GA4 property ID")
    endpoint = f"https://analyticsdata.googleapis.com/v1beta/properties/{property_id}:runReport"
    token = google_token(service_account, GA_SCOPE)
    result = api(endpoint, {
        "dateRanges": [{"startDate": "30daysAgo", "endDate": "3daysAgo"}],
        "dimensions": [{"name": "landingPage"}, {"name": "sessionDefaultChannelGroup"}],
        "metrics": [{"name": "sessions"}, {"name": "keyEvents"}],
        "dimensionFilter": {"filter": {"fieldName": "sessionDefaultChannelGroup",
                                      "stringFilter": {"value": "Organic Search"}}},
        "limit": 100,
    }, token)
    def funnel():
        events = api(endpoint, {
            "dateRanges": [{"startDate": "30daysAgo", "endDate": "3daysAgo"}],
            "dimensions": [{"name": "eventName"}, {"name": "sessionDefaultChannelGroup"}],
            "metrics": [{"name": "eventCount"}, {"name": "totalUsers"}],
            "dimensionFilter": {"filter": {"fieldName": "eventName", "inListFilter": {"values": [
                "bill_sample_started", "bill_sample_completed", "bill_sample_error",
                "bill_audit_started", "bill_audit_completed", "bill_audit_error",
                "bill_audit_review_started", "bill_audit_review_error", "bill_audit_review_requested",
                "generate_lead"]}}},
        }, token)
        return {"status": "checked", "rows": events.get("rows", [])}
    return {"status": "checked", "rows": result.get("rows", []), "funnel": check("GA4 events", funnel)}


def main():
    site = audit()
    write(WORK / "site.json", site)
    load_history()
    pending = read(HISTORY / "measurements.json")
    raw_google = os.getenv("GSC_SERVICE_ACCOUNT_JSON")
    service_account = check("Google service account", lambda: json.loads(raw_google)) if raw_google else None
    console = unchecked("GSC_SERVICE_ACCOUNT_JSON is missing")
    indexing = console
    if service_account:
        token = check("Google authorization", lambda: google_token(service_account, GSC_SCOPE))
        if isinstance(token, str):
            property_id = os.getenv("SEO_GSC_PROPERTY") or "sc-domain:" + urlsplit(ORIGIN).hostname
            console = check("Search Console", lambda: gsc(token, property_id, site["pages"], pending))
            urls = sorted(site["pages"])
            with ThreadPoolExecutor(max_workers=4) as pool:
                results = pool.map(lambda url: check("URL Inspection", lambda: index_status(url, token, property_id)), urls)
                indexing = {"status": "checked", "urls": dict(zip(urls, results))}
            previous_path = HISTORY / "latest.json"
            previous = read(previous_path).get("indexing", {}) if previous_path.exists() else {}
            indexing["regressions"] = [
                {"url": url, "before": previous[url], "after": row}
                for url, row in indexing["urls"].items() if previous.get(url, {}).get("verdict") == "PASS"
                and row.get("verdict") and (row["verdict"] != "PASS" or (
                    previous[url].get("googleCanonical") == url and row.get("googleCanonical") != url
                ))
            ]
        else:
            console = indexing = token
    # No direct paid calls. Only the daily Codex job may redeem a D1 reservation.
    serp_data = unchecked("Use budgeted research or Chrome")
    ai = {query: {surface: unchecked("Requires direct observation")
                  for surface in ("ChatGPT Search", "Perplexity Sonar", "Google AI Overviews")}
          for query in read(ROOT / "seo/queries.json")["ai_visibility"]}
    property_id = os.getenv("SEO_GA4_PROPERTY_ID")
    ga = (check("GA4", lambda: analytics(service_account, property_id)) if property_id and service_account
          else unchecked("SEO_GA4_PROPERTY_ID and GSC_SERVICE_ACCOUNT_JSON are required"))
    query_targets = {}
    for row in console.get("queries", []):
        if row["impressions"] >= 10:
            query_targets.setdefault(row["query"], []).append(row["url"])
    overlaps = {query: sorted(set(urls)) for query, urls in query_targets.items() if len(set(urls)) > 1}
    write(WORK / "evidence.json", {"site": site, "search_console": console, "indexing": indexing,
                                  "observed_query_overlaps": overlaps,
                                  "serp": serp_data, "analytics": ga, "ai_visibility": ai})
    print(f"Checked {site['sitemap_count']} production sitemap URLs; {len(site['issues'])} findings.")


if __name__ == "__main__":
    main()
