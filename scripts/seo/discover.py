"""Combine verified Web performance and search results into one editor queue."""
import argparse
import csv
from datetime import date, datetime, timedelta
from pathlib import Path
import re
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

import ledger
from research import CALCULATORS, candidates
from seo_site import ORIGIN, ROOT, WORK, read, write


def key(term):
    return " ".join(re.findall(r"[a-z0-9]+", term.lower()))


def clean(term):
    return (isinstance(term, str) and 3 <= len(term) <= 124 and
            re.fullmatch(r"[\w $?.'-]+", term) and not re.search(r"\d{7}", term))


def relevant(term):
    return bool(re.search(r"\b(ai|llms?|vllm|ollama|gpus?|inference|agents?|tokens?|openrouter|claude|gpt|openai|api|chatbots?|gemini|qwen|litellm|smollm2|open model)\b", key(term))
                and re.search(r"cost|pric|bill|calculat|benchmark|budget|margin|optim|self host|throughput|saving|tokens per second|allowance|credit|duplicate|failed|accuracy|balance|retainer|audit|proposal|spend|finops|break even|cheaper| vs ", key(term)))


def normalize_url(url):
    u = urlsplit(url)
    return u.netloc.lower().removeprefix("www.") + u.path.rstrip("/")


def intent_overlap(a, b):
    common = len({normalize_url(u) for u in a} & {normalize_url(u) for u in b})
    def tools(urls):
        return sum(bool(re.search(r"tool|calculator|estimator|generator", u)) for u in urls) > len(urls)/2
    return common >= 3 or (common == 2 and tools(a) == tools(b))


def browser(raw):
    """Only page-filtered queries and actual page/device rows qualify."""
    window = raw["date_window"]
    if window.get("complete_dates_in_report") != 28:
        return {}
    pages, queries, devices = {}, [], []
    posts = raw.get("blog_filter", {}).get("visible_posts", [])
    other = raw.get("title_screen", {}).get("device_data", [])
    for row in posts + other:
        url = ORIGIN + row["path"]
        def stats(item):
            return dict(impressions=item["impressions"], clicks=item["clicks"],
                        ctr=item["clicks"]/item["impressions"], position=item["position"])
        if row.get("impressions"):
            pages[url] = stats(row)
        for q in row.get("queries", []):
            if q.get("impressions"):
                queries.append(dict(url=url, query=q["query"], **stats(q)))
        for d in row.get("devices", []):
            if d.get("impressions", 0) >= 20:
                devices.append(dict(keys=[url, d["device"].upper()], **stats(d)))
    return dict(window=[window["from"], window["through"]], pages=pages, queries=queries,
                devices=list({tuple(row["keys"]): row for row in devices}.values()),
                terms=raw.get("unfiltered_queries", []),
                holds=raw.get("title_screen", {}).get("active_matchup_holds", []))


def sources(path):
    data = read(path)
    if data.get("status_code") != 20000:
        return
    for task in data.get("tasks", []):
        if task["status_code"] != 20000:
            continue
        for result in task.get("result") or []:
            if result.get("location_code") != 2840 or result.get("language_code") != "en":
                continue
            organic, related = [], []
            for item in result.get("items") or []:
                if item.get("type") == "organic":
                    organic.append(item["url"])
                elif item.get("type") == "related_searches":
                    related.extend(item.get("items") or [])
                elif item.get("type") == "people_also_ask":
                    related.extend(r.get("title") for r in item.get("items") or [])
                elif item.get("keyword") and item.get("keyword_info"):
                    yield dict(query=item["keyword"], volume=item["keyword_info"].get("search_volume"),
                               difficulty=(item.get("keyword_properties") or {}).get("keyword_difficulty"))
            if organic:
                yield dict(query=result["keyword"], results=organic[:10], related=related)


def plan(today, state, site, gsc, inputs, mapped):
    day = str(today)
    pages = site["pages"]
    terms = state.setdefault("terms", {})
    targets, conflicts, observations, changes, rechecks = {}, [], {}, [], []
    def learn(term, source):
        if not clean(term) or not relevant(term):
            return {}
        return terms.setdefault(key(term), dict(query=term, first=day, source=source))
    for row in mapped:
        learn(row["query"], "map")
        if row["target_url"]:
            targets.setdefault(key(row["query"]), set()).add(row["target_url"])
    aliases = read(ROOT/"seo/intents.json")
    for k, url in aliases.items():
        if url and ORIGIN+url in pages:
            targets.setdefault(k, set()).add(ORIGIN+url)
    for record in inputs:
        row = learn(record.get("query"), record.get("source", "DataForSEO"))
        if row and record.get("volume") is not None:
            row.update(volume=record["volume"], difficulty=record.get("difficulty"), measured=day)
        urls = list(dict.fromkeys(u for u in record.get("results", []) if isinstance(u, str)
                                   and u.startswith(("https://","http://")) and len(u) < 280))
        if row and len(urls) >= 3:
            row.update(results=urls[:10], searched=day)
        for term in record.get("related", []):
            observed = learn(term, "related")
            if observed:
                observed["sightings"] = sorted(set(observed.get("sightings", []) + [day]))[-3:]
    start, end = map(date.fromisoformat, gsc["window"]) if gsc.get("window") else (None, None)
    valid = bool(end and (end-start).days == 27 and 0 < (today-end).days <= 7)
    if not valid:
        gsc = {}
    for term in gsc.get("terms", []):
        learn(term, "GSC")
    qs = [r for r in gsc.get("queries", []) if r["url"] in pages and clean(r["query"])]
    for row in qs:
        k = key(row["query"])
        if row["impressions"] > observations.get(k, {}).get("impressions", 0):
            observations[k] = row
        owner = learn(row["query"], "GSC")
        if owner:
            owner.update(last_url=row["url"], last_seen=day)
        targets.setdefault(k, set()).add(row["url"])
    for k, row in terms.items():
        if row.get("last_url") in pages and row.get("last_seen","") >= str(today-timedelta(days=90)):
            targets.setdefault(k, set()).add(row["last_url"])
    # A query that already leads to an indexed URL gets an in-place review first.
    for k, urls in targets.items():
        if len(urls) > 1:
            conflicts.append(dict(query=k, urls=sorted(urls)))
    holds = {ORIGIN+p for p in gsc.get("holds", [])}
    # Owner-directed content releases get the same 28 complete days as automatic edits.
    for path, published in read(ROOT/"seo/content-updates.json").items():
        if ORIGIN + path in pages and (not start or start <= date.fromisoformat(published)):
            holds.add(ORIGIN + path)
    for item in state.get("reviews", []):
        if item["status"] in ("pending","merged","deploying","blocked","rolled-back","needs-verification"):
            holds.add(item["url"])
        elif item["status"] == "live":
            published = date.fromisoformat(item["published"])
            if not start or start <= published:
                holds.add(item["url"])
            elif "after" not in item:
                # Never mix device, query and page-level windows.
                after = gsc["pages"].get(item["url"])
                if item["kind"] == "refresh":
                    after = next((r for r in qs if r["url"] == item["url"] and
                                  key(r["query"]) == key(item["query"])), None)
                if item["kind"] == "title":
                    after = next((r for r in gsc["devices"] if r["keys"] ==
                                  [item["url"], item["baseline"]["device"]]), None)
                if after:
                    item.update(after=after, after_window=gsc["window"])
                else:
                    holds.add(item["url"])
                rechecks.append(dict(pr=item["pr"], before=item.get("baseline"), after=after))
        elif item["status"] == "declined" and item["until"] >= day:
            holds.add(item["url"])
    refresh, titles = candidates(qs, gsc.get("devices", []), gsc.get("pages", {}), [])
    # Page-only evidence is a prompt to inspect filtered queries, never permission to ship.
    watch = sorted((dict(url=url, **stats) for url, stats in gsc.get("pages", {}).items()
                    if url in pages and (url in CALCULATORS or url.startswith(ORIGIN+"/blog/"))
                    and 8 <= stats["position"] <= 20 and stats["impressions"] >= 10),
                   key=lambda r: (r["url"] not in CALCULATORS, -r["impressions"]))
    chosen = {}
    for kind, rows in (("refresh", refresh), ("title", titles)):
        for row in rows:
            url = row["url"]
            if url in holds or len(targets.get(key(row["query"]), ())) > 1:
                continue
            if kind == "title" and url == ORIGIN+"/tools/ai-credits-pricing-calculator":
                continue  # shared title code is outside the scoped example
            if url in chosen:
                if kind == "title" and chosen[url]["kind"] == "refresh":
                    chosen[url].setdefault("combined_title", row)
                continue
            chosen[url] = dict(kind=kind, query=row["query"], url=url, baseline=row)
    # High exposure well below page one merits a body/intent review, never a CTR claim.
    for url, stats in sorted(gsc.get("pages", {}).items(), key=lambda p: -p[1]["impressions"]):
        if (url in holds or url not in pages or url in chosen or stats["impressions"] < 100 or
                stats["clicks"] > 1 or not 20 < stats["position"] <= 50):
            continue
        q = next((r["query"] for r in mapped if r["target_url"] == url), None)
        if q:
            chosen[url] = dict(kind="coverage", query=q, url=url, baseline=stats)
    for item in chosen.values():
        row = terms.get(key(item["query"]), {})
        alternatives = [terms[k] for k, path in aliases.items() if path and ORIGIN+path == item["url"]
                        and k in terms and terms[k].get("searched") == day and terms[k].get("results")]
        if not row.get("results") and alternatives and item["kind"] == "coverage":
            row = alternatives[0]
            item.update(query=row["query"])
        item.update(window=gsc["window"], results=row.get("results", []) if row.get("searched")==day else [])
        changes.append(item)

    def priority(k):
        row = terms[k]
        return (observations.get(k, {}).get("impressions", 0)*2 +
                min(row.get("volume") or 0, 1000)/(1+(row.get("difficulty") or 0)/10))
    queue, research = [], []
    ordered = sorted(terms, key=lambda k: (-priority(k), k))
    heads = [k for k in ordered if k in targets and terms[k].get("results")]
    for k in ordered:
        row = terms[k]
        if k in targets or (k in aliases and not aliases[k]) or "calculator" in k.split():
            continue
        query = row["query"]
        url = ORIGIN + "/blog/" + k.replace(" ", "-")
        if url in pages or url in holds or any(key(i["query"]) == k and i["url"] in holds
                                               for i in state.get("reviews", [])):
            continue
        fresh = bool(row.get("results")) and row.get("searched","") >= str(today-timedelta(days=7))
        matches = [h for h in heads if fresh and intent_overlap(row.get("results", []), terms[h]["results"])]
        if matches:
            conflicts.append(dict(query=query, overlaps=terms[matches[0]]["query"]))
            continue
        measured = row.get("measured","") >= str(today-timedelta(days=35))
        repeated = sum(d >= str(today-timedelta(days=30)) for d in row.get("sightings", [])) >= 2
        if not fresh or not (repeated or (measured and (row.get("volume") or 0) >= 10)):
            research.append(query)
            continue
        heads.append(k)
        queue.append(dict(kind="new", query=query, url=url, results=row["results"], volume=row.get("volume"),
                          difficulty=row.get("difficulty"), searched=row["searched"]))
    for item in state.get("reviews", []):
        if item["status"] in ("pending","merged","deploying","blocked","rolled-back","needs-verification"):
            queue = [q for q in queue if not intent_overlap(q["results"], item.get("results", []))]
    # Rotate through unmeasured seeds even on days without API access.
    research.sort(key=lambda q: (terms[key(q)].get("checked", ""), -priority(key(q))))
    seeds = [item["query"] for item in changes if not item["results"]][:2]
    rotation = [row["query"] for row in mapped if row["target_url"] and key(row["query"]) in terms]
    # Rotate long-tail hypotheses separately from broad seeds. No implied demand.
    tails = [row["query"] for row in mapped if len(key(row["query"]).split()) >= 5
             and key(row["query"]) in terms and row["target_url"] not in holds
             and terms[key(row["query"])].get("searched") != day]
    if tails:
        seeds.append(tails[today.toordinal() % len(tails)])
    seeds += research[:2]
    rotation = [q for q in rotation if not targets.get(key(q), set()).intersection(holds)]
    if rotation:
        seeds.append(rotation[today.toordinal() % len(rotation)])
    seeds = list(dict.fromkeys(q for q in seeds if terms.get(key(q), {}).get("searched") != day))
    for q in seeds:
        if key(q) in terms:
            terms[key(q)]["checked"] = day
    for k in ordered:
        row = terms[k]
        if row.get("searched","") < str(today-timedelta(days=7)):
            row.pop("results", None)
    # Keep result URLs for recent high-priority searches, not a growing archive of SERPs.
    for k in sorted([k for k in ordered if terms[k].get("results")],
                    key=lambda k: terms[k]["searched"], reverse=True)[18:]:
        terms[k].pop("results", None)
        terms[k].pop("searched", None)
    # Retain the map and current observations even when a large backlog shares a first-seen date.
    pinned = [key(r["query"]) for r in mapped if key(r["query"]) in terms]
    keep = list(dict.fromkeys(pinned + [k for k in observations if k in terms][:40] + ordered[:80] +
                              sorted(terms, key=lambda k: terms[k]["first"], reverse=True)))
    state["terms"] = {k: terms[k] for k in keep[:180]}
    return dict(day=day, terms=len(terms), window=gsc.get("window"), holds=sorted(holds),
                watch=watch, new=queue, improvements=changes, conflicts=conflicts, check=seeds,
                overview=[q for q in research if not terms[key(q)].get("measured") or
                          terms[key(q)]["measured"] < str(today-timedelta(days=30))][:10],
                rechecks=rechecks, reviews=state.get("reviews", []))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--sync", action="store_true", help="Persist discoveries in D1")
    parser.add_argument("--import-dir", type=Path, help="Same-day provider responses only")
    args = parser.parse_args()
    today = datetime.now(ZoneInfo("America/New_York")).date()
    rev, state = ledger.load() if args.sync else (0, {})
    site = read(WORK/"site.json")
    console = read(WORK/"evidence.json")["search_console"]
    chrome = WORK/f"search-console-{today}.json"
    if console.get("status") != "checked" and chrome.exists():
        raw = read(chrome)
        if raw.get("observed_on") == str(today):
            console = browser(raw)
    inputs = []
    observations = WORK/f"search-{today}.json"
    if observations.exists():
        inputs.extend(read(observations))
    files = list(WORK.glob(f"dataforseo-{today}-*.json"))
    if args.import_dir:
        if read(args.import_dir/"costs.json")["date"] != str(today):
            raise SystemExit("Import requires today's evidence")
        files.extend(args.import_dir.glob("*.json"))
    for path in sorted(files):
        try:
            inputs.extend(sources(path))
        except (ValueError, KeyError, TypeError, AttributeError):
            print("Unchecked input", path.name)
    with (ROOT/"seo/keyword-map.csv").open(encoding="utf-8", newline="") as file:
        result = plan(today, state, site, console, inputs, list(csv.DictReader(file)))
    if args.sync:
        ledger.save(rev, state)
    write(WORK/"queue.json", result)
    print({k: result[k] for k in ("day","terms","window","check","overview")})
    for kind in ("new", "improvements"):
        print(kind, [(item["kind"],item["query"]) for item in result[kind][:10]])


if __name__ == "__main__":
    main()
