"""Fail closed on any change beyond one registered editorial target."""
import csv
import io
import json
import re
import subprocess

from discover import key
from seo_site import ORIGIN, ROOT

GUIDES = "artifacts/tokencalc/src/content/guides/"
MAP = "seo/keyword-map.csv"
SITEMAP = "artifacts/tokencalc/public/sitemap.xml"
PAGES = "artifacts/tokencalc/src/pages/"
COPY = {
    "/compare": "CompareIndex", "/llm-pricing": "LlmPricingPage",
    "/cost-per-user": "CostPerUser", "/budget-planner": "BudgetPlanner",
    "/tools/ai-credits-pricing-calculator": "CreditsExample",
    "/margin-calculator": "MarginSimulator", "/tools": "ToolsIndex",
    "/blog": "Blog", "/blog/how-to-calculate-llm-cost-per-user": "BlogCostPerUser",
    "/blog/ai-api-budget-planning-for-startups": "BlogBudgetPlanning",
    "/blog/how-to-price-ai-support-chatbot": "BlogSupportChatbotPricing",
}


def updated_map(source, item, day):
    reader = csv.DictReader(io.StringIO(source))
    rows = list(reader)
    query = key(item["query"])
    if any(r["target_url"] and (r["target_url"] == item["url"] or key(r["query"]) == query)
           for r in rows):
        raise ValueError("Query or URL already mapped")
    rows = [r for r in rows if key(r["query"]) != query]
    rows.append(dict(query=item["query"], intent="informational", monthly_volume=item["volume"],
                     difficulty=item["difficulty"], target_url=item["url"], status="live", last_checked=day))
    out = io.StringIO()
    writer = csv.DictWriter(out, reader.fieldnames, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    return out.getvalue()


def assert_content(item, paths, before, after):
    route = item["url"].removeprefix(ORIGIN)
    if item["url"] != ORIGIN + route or item["kind"] not in {"new","title","coverage","refresh"}:
        raise ValueError("Unknown origin or change type")
    blog = re.fullmatch(r"/blog/([a-z0-9]+(?:-[a-z0-9]+)*)", route)
    guide = GUIDES + blog[1] + ".json" if blog else None
    if item["kind"] == "new":
        if not guide or set(paths) != {guide, MAP, SITEMAP} or before(guide) is not None:
            raise ValueError("Expected exactly one new article and its generated files")
        article = json.loads(after(guide))
        if (article["query"] != item["query"] or article["date"] != item["submitted"] or
                after(MAP) != updated_map(before(MAP), item, item["submitted"])):
            raise ValueError("Unexpected keyword map or article identity")
        line = f'  <url><loc>{item["url"]}</loc></url>\n'
        xml = after(SITEMAP)
        if xml.count(line) != 1 or line in before(SITEMAP) or xml.replace(line, "") != before(SITEMAP):
            raise ValueError("Sitemap change exceeds the new article")
        return
    if guide and paths == [guide]:
        old, new = json.loads(before(guide)), json.loads(after(guide))
        if old["query"] != new["query"] or old["date"] != new["date"]:
            raise ValueError("Existing article identity or publication date changed")
        return
    page = COPY.get(route)
    slug = None
    if not page and blog:
        page, slug = "BlogPricingGuides", blog[1]
    if not page or paths != [PAGES + page + ".tsx"]:
        raise ValueError("This page or template needs manual review")
    subprocess.run(["node", "scripts/seo/editorial-copy.cjs"], cwd=ROOT, check=True, encoding="utf-8",
                   input=json.dumps(dict(before=before(paths[0]), after=after(paths[0]), slug=slug)))


def check_commit(item):
    sha, base = item["sha"], item["base"]
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=ROOT, encoding="utf-8")
    if git("show","-s","--format=%P",sha).strip() != base:
        raise ValueError("Expected a single commit based on the registered main")
    paths = git("diff","--no-renames","--name-only",base,sha).splitlines()
    def blob(ref, path):
        entry = git("ls-tree",ref,"--",path)
        if not entry:
            return None
        if not entry.startswith("100644 blob "):
            raise ValueError("Expected regular non-executable content files")
        return git("show",ref+":"+path)
    assert_content(item, paths, lambda p: blob(base,p), lambda p: blob(sha,p))


def check_slot(item, reviews):
    for r in reviews:
        if r.get("submitted") == item["submitted"] and (r["kind"] == "new") == (item["kind"] == "new"):
            raise ValueError("Today's article or improvement slot has already been used")
        if r["url"] == item["url"]:
            if r["status"] == "live" and (not item.get("window") or item["window"][0] <= r["published"]):
                raise ValueError("The post-release measurement window is still open")
            if r["status"] == "declined" and r["until"] >= item["submitted"]:
                raise ValueError("Topic was recently declined")
            if r["status"] not in ("live","declined"):
                raise ValueError("Already under review")
