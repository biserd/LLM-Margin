"""Prepare and register one evidence-backed publication or manual review."""
import argparse
from datetime import datetime
import json
import re
import subprocess
from shutil import which
from zoneinfo import ZoneInfo

import ledger
from discover import key
from editorial import GUIDES, MAP, SITEMAP, check_commit, check_slot, updated_map
from seo_site import DIST, ORIGIN, ROOT, WORK, Page, read, write

REPO = "biserd/LLM-Margin"


def cmd(*args):
    return subprocess.check_output(args, cwd=ROOT, encoding="utf-8").strip()


def pull(number):
    return json.loads(cmd("gh", "api", f"repos/{REPO}/pulls/{int(number)}"))


def today():
    return str(datetime.now(ZoneInfo("America/New_York")).date())


def scope(paths, item):
    if not paths:
        return False
    if item["kind"] == "new":
        return set(paths) == {MAP, SITEMAP, GUIDES + item["url"].split("/")[-1]+".json"}
    return all(re.fullmatch(r"artifacts/tokencalc/src/(pages/[A-Za-z0-9-]+\.tsx|content/guides/[\w-]+\.json)", p)
               for p in paths)


def select(queue, proposal):
    items = [q for q in queue["new"] + queue["improvements"] if key(q["query"]) == key(proposal["query"])]
    if len(items) != 1 or queue["day"] != today():
        raise ValueError("Run discovery today and select a single eligible query")
    item = items[0].copy()
    if item["url"] in queue["holds"] or len(item.get("results", [])) < 3:
        raise ValueError("Await measurement or research three organic results")
    if any(len(proposal[k].strip()) < 12 for k in ("gap","change","expected")):
        raise ValueError("Provide concrete evidence, the proposed change and a visible text check")
    item["results"] = item["results"][:3]
    item["expected"] = proposal["expected"]
    return item


def prepare(item):
    if item["kind"] != "new":
        raise ValueError("Edit the existing source in place for refresh, coverage or title work")
    guide = read(WORK/"guide.json")
    target = ROOT/GUIDES/(item["url"].split("/")[-1]+".json")
    if key(guide["query"]) != key(item["query"]) or target.exists() or guide["date"] != today():
        raise ValueError("Mismatched guide or slug already exists")
    mapping = updated_map((ROOT/MAP).read_text(encoding="utf-8"), item, today())
    write(target, guide)
    (ROOT/MAP).write_text(mapping, encoding="utf-8", newline="\n")
    cmd("node", "artifacts/tokencalc/scripts/build-seo-files.mjs")
    print("Prepared", target, "on the review branch. Commit only this change for preview.")


def validate_page(item, html, before):
    page = Page(html)
    values = page.signature()
    if (page.canonicals != [item["url"]] or any(len(values[k]) != 1 or not values[k][0]
        for k in ("title","description","h1")) or "noindex" in " ".join(page.robots).lower()):
        raise ValueError("Missing or ambiguous metadata, heading or canonical")
    if item["expected"] not in " ".join(" ".join(page.content).split()) and item["expected"] not in page.titles[0]:
        raise ValueError("Expected text is missing")
    if before:
        if item["kind"] == "coverage" and any(before[k] != values[k] for k in ("title","h1")):
            raise ValueError("Coverage proposals cannot change the title or H1")
        if item["kind"] == "title" and before["title"] == values["title"]:
            raise ValueError("Title did not change")
        if item["kind"] in ("refresh","coverage") and before["main_sha256"] == values["main_sha256"]:
            raise ValueError("No body change")
    return {k: values[k] for k in ("title","h1","description","canonical")}


def built(item, dist=DIST):
    url = item["url"]
    before = read(WORK/"site.json")["pages"].get(url)
    if bool(before) == (item["kind"] == "new"):
        raise ValueError("Production has changed. Recheck eligibility")
    route = url[len(ORIGIN):]
    if f"<loc>{url}</loc>" not in (dist/"sitemap.xml").read_text(encoding="utf-8"):
        raise ValueError("Missing sitemap entry")
    if item["kind"] == "new" and route not in Page((dist/"blog/index.html").read_text(encoding="utf-8")).links:
        raise ValueError("Missing link from the blog")
    html = (dist/route.lstrip("/")/"index.html").read_text(encoding="utf-8")
    return validate_page(item, html, before)


def preview(item):
    if cmd("git","status","--porcelain") or not cmd("git","branch","--show-current").startswith("seo/editor-"):
        raise ValueError("Commit the candidate on a review branch first")
    directory = ROOT/"artifacts/tokencalc"
    route = item["url"][len(ORIGIN):]
    for command in ([which("pnpm") or "pnpm", "exec", "vite", "build", "--outDir", "dist/review"],
                    ["node","scripts/prerender.mjs","--review",route],
                    ["node","scripts/verify-rendered-seo.mjs","--expected-pages",json.dumps({route:item["expected"]}),"--review",route]):
        subprocess.run(command, cwd=directory, check=True)
    metadata = built(item, DIST.parent/"review")
    write(WORK/"review-proof.json", dict(sha=cmd("git","rev-parse","HEAD"), metadata=metadata))
    print(metadata)


def require_lease():
    token = read(WORK/"lease.json")["token"]
    if not re.fullmatch("[0-9a-f]{32}", token) or not ledger.d1(
            f"SELECT 1 FROM seo_state WHERE name='lease' AND revision>unixepoch() AND payload='{token}'"):
        raise ValueError("No active SEO run lease")


def submit(item, proposal, number, automatic=False):
    branch = cmd("git","branch","--show-current")
    if not re.fullmatch(r"seo/editor-[a-z0-9-]+", branch) or cmd("git","status","--porcelain"):
        raise ValueError("Commit the proposal alone on a clean seo/editor- branch")
    cmd("git","fetch","origin","main")
    if cmd("git","rev-parse","HEAD^") != cmd("git","rev-parse","origin/main"):
        raise ValueError("Review requires one commit on current main")
    paths = cmd("git","diff","--name-only","HEAD^","HEAD").splitlines()
    if not scope(paths, item):
        raise ValueError("Candidate changes files outside allowed scope")
    item["metadata"] = built(item, DIST.parent/"review")
    if (read(WORK/"review-proof.json") != dict(sha=cmd("git","rev-parse","HEAD"), metadata=item["metadata"])
            or read(WORK/"rendered-review.json")["status"] != "passed"):
        raise ValueError("Rendered verification required")
    rev, state = ledger.load()
    reviews = state.setdefault("reviews", [])
    sha = cmd("git","rev-parse","HEAD")
    item.update(sha=sha, branch=branch, submitted=today(), base=cmd("git","rev-parse","origin/main"),
                automatic=automatic)
    check_slot(item, reviews)
    if automatic:
        require_lease()
        check_commit(item)
    notice = ("Eligible for automatic publication after successful checks on this exact revision."
              if automatic else "Mark ready and manually merge to approve this revision. Close to decline.")
    if not number:
        body = (f"Proposed for {item['url']}\n\n{proposal['gap']}\n\n{proposal['change']}\n\n"
                + "Search results reviewed\n\n" + "\n".join("- "+s for s in item["results"])
                + "\n\nValidated in a separate preview with rendered SEO checks. The full production build runs in CI. "
                + notice)
        (WORK/"review.md").write_text(body,encoding="utf-8")
        cmd("git","push","origin",f"HEAD:refs/heads/{branch}")
        title = ("SEO content | " if automatic else "Editorial review | ") + item["query"]
        url = cmd("gh","pr","create",*(() if automatic else ("--draft",)),"--repo",REPO,
                  "--head",branch,"--base","main","--title",title,"--body-file",str(WORK/"review.md"))
        print(url, flush=True)
        number = int(url.split("/")[-1])
    pr = pull(number)
    if (pr["state"] != "open" or pr["head"]["sha"] != sha or pr["head"]["ref"] != branch or
            pr["head"]["repo"]["full_name"] != REPO or pr["base"]["ref"] != "main" or pr.get("auto_merge")
            or (automatic and (pr["draft"] or pr["user"]["login"] != "biserd" or pr["base"]["sha"] != item["base"]))):
        raise ValueError("Review identity mismatch")
    item.update(pr=number, status="pending")
    reviews.append(item)
    ledger.save(rev, state)
    print("Queued for automatic checks" if automatic else "Awaiting editorial approval", number, sha)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("action", choices=["prepare","preview","check","submit"])
    p.add_argument("--register",type=int,help="Recover an existing open review after interruption")
    p.add_argument("--auto", action="store_true", help="Register copy-only changes for automatic merge after CI")
    args = p.parse_args()
    proposal = read(WORK/"proposal.json")
    item = select(read(WORK/"queue.json"), proposal)
    if args.action == "prepare":
        if not cmd("git","branch","--show-current").startswith("seo/editor-"):
            raise SystemExit("Create a review branch first")
        prepare(item)
    elif args.action == "preview":
        preview(item)
    elif args.action == "check":
        print(built(item))
    else:
        submit(item, proposal, args.register, args.auto)
