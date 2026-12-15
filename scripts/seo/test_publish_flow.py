"""Offline rehearsal of an automatic release, including the deployment guard."""
from contextlib import ExitStack
import json
import unittest
from unittest.mock import patch

import publish
from release import REPO


class AutomaticRelease(unittest.TestCase):
    def setUp(self):
        self.item = dict(automatic=True, status="pending", pr=9, sha="exact", base="base",
                         url="https://llmmargin.com/blog/one", branch="seo/editor-one", kind="new")
        self.state = {"reviews": [self.item]}
        self.pr = dict(number=9, user=dict(login="biserd"), draft=False, merged=False, state="open",
                       head=dict(repo=dict(full_name=REPO), ref=self.item["branch"], sha="exact"),
                       base=dict(repo=dict(full_name=REPO), ref="main", sha="base"))
        self.checks = [dict(name="check",workflow="Daily SEO",bucket="pass"),
                       dict(name="Workers Builds: llm-margin",workflow="",bucket="pass")]
        self.info = dict(isDraft=False, mergeStateStatus="CLEAN", baseRefOid="base",
                         headRefOid="exact", reviewDecision="")
        stack = ExitStack()
        self.addCleanup(stack.close)
        for fn in ("cmd","worker","deployments","check_main","audit","verify","run","require_lease",
                   "check_commit","pull","wait_for_checks","wait_for_main_build","scope"):
            setattr(self,fn,stack.enter_context(patch.object(publish,fn)))
        self.store = stack.enter_context(patch.object(publish,"ledger"))
        self.process = stack.enter_context(patch.object(publish.subprocess,"run"))
        stack.enter_context(patch.object(publish.time,"sleep"))
        self.store.load.return_value = (1,self.state)
        self.store.save.return_value = 2
        self.process.return_value.stdout = json.dumps(self.checks)
        self.pull.side_effect = lambda _: self.pr.copy()
        self.audit.return_value = dict(pages={"home":{}},issues=[])
        self.worker.side_effect = ["old","new","new"]
        self.check_main.side_effect = lambda: "merged" if self.pr["merged"] else "base"
        self.verify.return_value = "live"
        self.cmd.side_effect = self.command

    def command(self,*args):
        if args[:3] == ("gh","api","user"):
            return "biserd"
        if args[:3] == ("gh","pr","view"):
            return json.dumps(self.info)
        if args[:3] == ("gh","pr","checks"):
            return json.dumps(self.checks)
        if args[:3] == ("gh","api","--method"):
            self.assertIn("sha=exact",args)
            self.assertIn("repos/biserd/LLM-Margin/pulls/9/merge",args)
            self.assertEqual(self.item["previous"],"old")
            self.pr.update(merged=True,merged_by=dict(login="biserd"),merge_commit_sha="merged",state="closed")
            return json.dumps({"merged":True,"sha":"merged"})
        if args[:2] == ("git","rev-parse"):
            return "merged"
        if args[:2] == ("git","fetch") and self.pr["merged"]:
            return ""
        if args[0] == "git":
            return ""
        self.fail(args)

    def test_auto_merge_then_confirm_live_without_redeploying(self):
        publish.automatic()
        self.assertEqual(self.item["status"],"live")
        self.assertEqual(self.item["worker"],"new")
        self.wait_for_main_build.assert_called_once_with("merged")
        self.run.assert_called_once_with("git","merge","--ff-only","origin/main")
        self.assertIn("published",self.item)

    def test_manual_drafts_are_never_advanced(self):
        del self.item["automatic"]
        publish.automatic()
        self.cmd.assert_not_called()
        self.store.save.assert_not_called()

    def test_stale_approval_or_failed_checks_never_merge(self):
        self.info["reviewDecision"] = "CHANGES_REQUESTED"
        with self.assertRaises(ValueError):
            publish.automatic()
        self.assertFalse(self.pr["merged"])
        self.store.save.assert_not_called()

    def test_repeated_regression_only_rolls_back_our_worker(self):
        self.verify.return_value = "regression"
        self.deployments.return_value = [dict(versions=[dict(percentage=100,version_id=v)]) for v in ("new","old")]
        with self.assertRaises(SystemExit):
            publish.automatic()
        self.assertEqual(self.item["status"],"rolled-back")
        self.assertEqual(self.verify.call_count,2)
        self.assertEqual(self.run.call_args.args[-3:],("rollback","old","--yes"))

    def test_changed_deployment_never_rolls_back(self):
        self.verify.return_value = "regression"
        self.deployments.return_value = [dict(versions=[dict(percentage=100,version_id=v)]) for v in ("later","new")]
        with self.assertRaises(SystemExit):
            publish.automatic()
        self.assertEqual(self.item["status"],"needs-verification")
        self.run.assert_called_once_with("git","merge","--ff-only","origin/main")
