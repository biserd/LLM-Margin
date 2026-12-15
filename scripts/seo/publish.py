"""Reconcile registered revisions. --auto can merge validated, copy-only PRs as the owner."""
import argparse
from datetime import date, datetime, timedelta
import json
from shutil import which
import subprocess
import time
from zoneinfo import ZoneInfo

import ledger
from editorial import check_commit
from release import REPO, built, cmd, pull, require_lease, scope, today, validate_page
from seo_site import ORIGIN, ROOT, WORK, audit, write, request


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
    # Autonomous merges additionally require a successful Cloudflare preview.
    required = [c for c in checks if c["name"] != "Workers Builds: llm-margin" or c.get("workflow")]
    return (any(c.get("workflow") == "Daily SEO" and c["name"] == "check" and c["bucket"] == "pass"
                for c in required) and all(c["bucket"] in ("pass","skipping") for c in required))


def run(*args):
    subprocess.run(args, cwd=ROOT, check=True)


def deployments():
    rows = json.loads(cmd("node",str(ledger.WRANGLER),"deployments","list","--json"))
    return sorted(rows, key=lambda row:row["created_on"], reverse=True)


def worker():
    versions = deployments()[0]["versions"]
    if len(versions) != 1 or versions[0]["percentage"] != 100:
        raise ValueError("Cannot automatically update a split deployment")
    return versions[0]["version_id"]


def verify(approved, before):
    site = audit()
    if not site["pages"] or not set(before["pages"]).issubset(site["pages"]):
        return "incomplete"
    if len(site["pages"]) < before.get("minimum_pages", 0):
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
    expected = {i["url"].removeprefix(ORIGIN): i["expected"] for i in approved}
    for command in (["node","scripts/verify-public.mjs"],
                    ["node","artifacts/tokencalc/scripts/verify-rendered-seo.mjs","--expected-pages",json.dumps(expected)]):
        code = subprocess.run(command,cwd=ROOT).returncode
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


def mergeable(item, pr, info, checks, head):
    """A draft, a changed base, an external revision or a failing check is never auto-approved."""
    return (item.get("automatic") is True and item["status"] == "pending"
            and decision(item, pr) == "pending" and pr["state"] == "open" and not pr["draft"]
            and pr["user"]["login"] == "biserd" and pr["base"]["sha"] == item["base"] == head
            and info["headRefOid"] == item["sha"] and info["baseRefOid"] == head
            and info["mergeStateStatus"] == "CLEAN" and not info["isDraft"]
            and info.get("reviewDecision") in ("", None, "APPROVED")
            and review_checks(checks)
            and any(c["name"] == "Workers Builds: llm-margin" and c["bucket"] == "pass" for c in checks)
            and all(c["bucket"] in ("pass","skipping") for c in checks))


def wait_for_checks(number):
    # A newly opened PR can briefly have no checks or only one of the two.
    for _ in range(90):
        result = subprocess.run(["gh","pr","checks",number,"--repo",REPO,"--json","bucket,name,workflow"],
                                cwd=ROOT, text=True, capture_output=True)
        if result.returncode not in (0, 8) and "no checks reported" not in result.stderr.lower():
            raise ValueError("Unable to confirm successful GitHub and Cloudflare checks")
        checks = json.loads(result.stdout or "[]")
        if any(c["bucket"] not in ("pending","pass","skipping") for c in checks):
            raise ValueError("A PR check failed or was cancelled")
        if (review_checks(checks)
                and any(c["name"] == "Workers Builds: llm-margin" and c["bucket"] == "pass" for c in checks)):
            return
        time.sleep(20)
    raise TimeoutError("Awaiting GitHub and Cloudflare checks. Keep the same registered PR")


def wait_for_main_build(head):
    # A merge enqueues a new production build. Its preview upload is a different run.
    for _ in range(60):
        runs = json.loads(cmd("gh","api",f"repos/{REPO}/commits/{head}/check-runs"))["check_runs"]
        builds = [r for r in runs if r["name"] == "Workers Builds: llm-margin"]
        if builds and builds[0]["status"] == "completed":
            if builds[0]["conclusion"] != "success":
                raise ValueError("Cloudflare main build failed. Inspect before retrying")
            return
        time.sleep(15)
    raise TimeoutError("Cloudflare main build unconfirmed. Reconcile the same merge next run")


def release_is_current(head, deployed, previous):
    if check_main() != head or deployed == previous:
        return False
    rows = deployments()[:2]
    return len(rows) == 2 and all(
        len(row["versions"]) == 1 and row["versions"][0]["percentage"] == 100
        and row["versions"][0]["version_id"] == version
        for row, version in zip(rows, [deployed, previous]))


def automatic():
    """Process one candidate per call, sequentially from current main, including interrupted runs."""
    require_lease()
    rev, state = ledger.load()
    reviews = state.get("reviews", [])
    if any(r["status"] in ("deploying","merged","blocked","rolled-back","needs-verification") for r in reviews):
        raise ValueError("Investigate the unresolved release before automatically merging")
    ready = [r for r in reviews if r.get("automatic") is True and r["status"] == "pending"]
    if not ready:
        print("No eligible automatic release.")
        return
    if len(ready) != 1:
        raise ValueError("Publish sequentially from the current base")
    item, = ready
    number = str(item["pr"])
    head = check_main()
    if item["base"] != head or cmd("gh","api","user","--jq",".login") != "biserd":
        raise ValueError("Stale base or unexpected publisher")
    cmd("git","fetch","origin",f"refs/pull/{number}/head")
    check_commit(item)
    # Keep credentials local. The hosted workflow is read-only and runs on the exact PR.
    wait_for_checks(number)
    site = audit()
    if not site["pages"] or site["issues"] or (item["url"] in site["pages"]) == (item["kind"] == "new"):
        raise ValueError("Production baseline changed or is unhealthy")
    info = json.loads(cmd("gh","pr","view",number,"--repo",REPO,"--json",
                          "headRefOid,baseRefOid,isDraft,mergeStateStatus,reviewDecision"))
    checks = json.loads(cmd("gh","pr","checks",number,"--repo",REPO,"--json","bucket,name,workflow"))
    require_lease()
    if (ledger.load()[0] != rev or check_main() != head
            or not mergeable(item, pull(number), info, checks, head)):
        raise ValueError("Publication guard failed. Leave the PR open for inspection.")
    # Persist the rollback target before the merge can trigger the connected Worker.
    item["previous"] = worker()
    item["previous_pages"] = len(site["pages"])
    ledger.save(rev,state)
    result = json.loads(cmd("gh","api","--method","PUT",f"repos/{REPO}/pulls/{number}/merge",
                            "-f","merge_method=merge","-f","sha="+item["sha"]))
    if not result.get("merged"):
        raise ValueError("GitHub did not merge the registered SHA")
    print("Merged content", number, result["sha"], flush=True)
    cmd("git","fetch","origin","main")
    if cmd("git","rev-parse","origin/main") != result["sha"]:
        raise ValueError("Main moved. Reconcile before deploying")
    run("git","merge","--ff-only","origin/main")
    main()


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
    automatic_items = [i for i in approved if i.get("automatic")]
    if automatic_items:
        if len(approved) != 1 or not approved[0].get("previous"):
            raise ValueError("Cannot establish the production baseline for this merge")
        item = approved[0]
        check_commit(item)
        wait_for_main_build(head)
        deployed = worker()
        if deployed == item["previous"] or check_main() != head:
            raise ValueError("Cloudflare deployment not confirmed for the merged revision")
        # audit() checks the entire merged sitemap. A clean pre-merge audit was required.
        before = {"pages": {}, "issues": [], "minimum_pages": item["previous_pages"]}
        finish_deployment(approved, before, rev, state, head, item["previous"], deployed)
        return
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
    finish_deployment(approved, before, rev, state, head, current, deployed)


def finish_deployment(approved, before, rev, state, head, current, deployed):
    result = verify(approved,before)
    if result != "live":
        time.sleep(20)
        second = verify(approved,before)
        if second == result == "regression" and release_is_current(head, deployed, current):
            run("node",str(ledger.WRANGLER),"rollback",current,"--yes")
            result = "rolled-back"
        else:
            result = "live" if second == "live" else "needs-verification"
    if result == "live" and (worker() != deployed or check_main() != head):
        result = "needs-verification"
    for item in approved:
        item.update(status=result, worker=deployed)
        if result == "live":
            item.update(published=str(datetime.now(ZoneInfo("America/Los_Angeles")).date()))
    ledger.save(rev,state)
    print(result, deployed)
    if result != "live":
        raise SystemExit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--auto", action="store_true", help="Also merge an eligible registered content PR")
    args = parser.parse_args()
    main()
    if args.auto:
        automatic()
