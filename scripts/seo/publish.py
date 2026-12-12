"""Reconcile exact GitHub editorial revisions. Only the owner can release one by merging."""
from datetime import date, datetime, timedelta
import json
from shutil import which
import subprocess
import time
from zoneinfo import ZoneInfo

import ledger
from release import REPO, built, cmd, pull, scope, today, validate_page
from seo_site import ROOT, WORK, audit, write, request


def decision(item, pr):
    if (pr["base"]["ref"] != "main" or pr["base"]["repo"]["full_name"] != REPO or
            not pr["head"]["repo"] or pr["head"]["repo"]["full_name"] != REPO or
            pr["head"]["ref"] != item["branch"] or pr["head"]["sha"] != item["sha"]
            or pr.get("auto_merge") or item["pr"] != pr["number"]):
        return "blocked"
    if not pr["merged"]:
        return "declined" if pr["state"] == "closed" else "pending"
    if pr["draft"] or (pr.get("merged_by") or {}).get("login") != "biserd" or not pr["merge_commit_sha"]:
        return "blocked"
    return "merged"


def review_checks(checks):
    # Workers Builds is a separate, non-required upload of a preview version.
    # The trusted release is built again locally after manual approval.
    required = [c for c in checks if c["name"] != "Workers Builds: llm-margin" or c.get("workflow")]
    return (any(c.get("workflow") == "Daily SEO" and c["name"] == "check" and c["bucket"] == "pass"
                for c in required) and all(c["bucket"] in ("pass","skipping") for c in required))


def run(*args):
    subprocess.run(args, cwd=ROOT, check=True)


def worker():
    deployments = json.loads(cmd("node",str(ledger.WRANGLER),"deployments","list","--json"))
    versions = max(deployments, key=lambda item:item["created_on"])["versions"]
    if len(versions) != 1 or versions[0]["percentage"] != 100:
        raise ValueError("Cannot automatically update a split deployment")
    return versions[0]["version_id"]


def verify(approved, before):
    site = audit()
    if not site["pages"] or not set(before["pages"]).issubset(site["pages"]):
        return "incomplete"
    if any(issue not in before["issues"] for issue in site["issues"]):
        return "regression"
    for item in approved:
        status, _, html = request(item["url"])
        if status == 0:
            return "incomplete"
        try:
            if status != 200 or item["url"] not in site["pages"] or validate_page(item, html, None) != item["metadata"]:
                return "regression"
        except ValueError:
            return "regression"
    for script in ("scripts/verify-public.mjs","artifacts/tokencalc/scripts/verify-rendered-seo.mjs"):
        code = subprocess.run(["node",script],cwd=ROOT).returncode
        if code:
            return "regression" if code == 1 else "incomplete"
    return "live"


def check_main():
    cmd("git","fetch","origin","main")
    head = cmd("git","rev-parse","HEAD")
    if (cmd("git","branch","--show-current") != "main" or cmd("git","rev-parse","origin/main") != head
            or cmd("git","status","--porcelain")):
        raise ValueError("A clean, current main checkout is required")
    return head


def main():
    rev, state = ledger.load()
    approved = []
    changed = False
    for item in state.get("reviews", []):
        if item["status"] not in ("pending","merged","blocked"):
            continue
        pr = pull(item["pr"])
        status = decision(item, pr)
        print(item["pr"],status)
        changed |= status != item["status"]
        item.update(status=status)
        if status == "declined":
            item["until"] = str(date.fromisoformat(today()) + timedelta(days=60))
        if status == "merged":
            item["merge"] = pr["merge_commit_sha"]
            approved.append(item)
    if changed:
        rev = ledger.save(rev, state)
    if not approved:
        print("No approved release.")
        return
    head = check_main()
    if head not in {i["merge"] for i in approved}:
        raise ValueError("Main moved beyond the reviewed changes. Inspect before releasing.")
    for item in approved:
        cmd("git","merge-base","--is-ancestor",item["merge"],head)
        cmd("git","fetch","origin",f"refs/pull/{item['pr']}/head")
        paths = cmd("git","diff","--name-only",item["sha"]+"^",item["sha"]).splitlines()
        if not scope(paths, item) or cmd("git","diff","--name-only",item["sha"],head,"--",*paths):
            raise ValueError("Merged files differ from the review")
        # gh reports nonzero for any failed check. Evaluate the structured results.
        checks = subprocess.run(["gh","pr","checks",str(item["pr"]),"--repo",REPO,
                                 "--json","bucket,name,workflow"], text=True, capture_output=True)
        if not checks.stdout or not review_checks(json.loads(checks.stdout)):
            raise ValueError("Awaiting green review checks")
    before = audit()
    if not before["pages"] or before["issues"]:
        raise ValueError("Unhealthy baseline. Investigate before deploying.")
    # Workers Builds may have already deployed main since the merge.
    if all(item["url"] in before["pages"] for item in approved) and verify(approved,before) == "live":
        version = worker()
        for item in approved:
            item.update(status="live", worker=version,
                        published=str(datetime.now(ZoneInfo("America/Los_Angeles")).date()))
        ledger.save(rev,state)
        print("Verified already-live reviewed changes", version)
        return
    write(WORK/"site.json",before)
    run(which("pnpm") or "pnpm","build")
    run("node","artifacts/tokencalc/scripts/verify-rendered-seo.mjs","--dist")
    for item in approved:
        if built(item) != item["metadata"] or decision(item,pull(item["pr"])) != "merged":
            raise ValueError("Reviewed build or approval changed")
    current = worker()
    if check_main() != head:
        raise ValueError("Source changed during the build")
    for item in approved:
        item.update(status="deploying", previous=current)
    rev = ledger.save(rev,state)  # Only one runner can take this release.
    run("node",str(ledger.WRANGLER),"deploy")
    deployed = worker()
    if deployed == current:
        raise RuntimeError("No new deployment observed")
    result = verify(approved,before)
    if result != "live":
        time.sleep(20)
        second = verify(approved,before)
        if second == result == "regression" and worker() == deployed:
            run("node",str(ledger.WRANGLER),"rollback",current,"--yes")
            result = "rolled-back"
        else:
            result = "live" if second == "live" else "needs-verification"
    for item in approved:
        item.update(status=result, worker=deployed)
        if result == "live":
            item.update(published=str(datetime.now(ZoneInfo("America/Los_Angeles")).date()))
    ledger.save(rev,state)
    print(result, deployed)
    if result != "live":
        raise SystemExit(1)


if __name__ == "__main__":
    main()
