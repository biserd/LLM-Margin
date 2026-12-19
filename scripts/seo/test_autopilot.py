from datetime import date
import sqlite3
import unittest

from discover import browser, intent_overlap, plan
from ledger import record, reserve, status
from editorial import GUIDES, MAP, SITEMAP, assert_content, check_slot, updated_map
from publish import decision, mergeable, review_checks
from release import REPO, scope, validate_page
from seo_site import ORIGIN, ROOT

DAY = date(2026, 12, 12)
URL = ORIGIN + "/blog/future-post"
WINDOW = ["2026-11-13","2026-12-10"]
RESULTS = [f"https://docs{i}.example.org/guide" for i in range(4)]


class Budget(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.row_factory = sqlite3.Row
        self.db.executescript((ROOT/"migrations/0005_seo_autopilot.sql").read_text())
        self.db.executescript((ROOT/"migrations/0006_seo_receipts.sql").read_text())
        self.day = date(2027,1,4)

    def execute(self, sql):
        return self.db.execute(sql).fetchall()

    def get(self, day, term, kind="serp"):
        return reserve(kind,[term],day=day,execute=self.execute)

    def response(self, reservation, cost, task_id="provider-task"):
        request = reservation["request"]
        task = dict(status_code=20000, id=task_id, path=request["path"].strip("/").split("/"),
                    data=request["data"][0], cost=cost, result=[{"items":[]}])
        return dict(status_code=20000, cost=cost, tasks=[task])

    def test_history_and_settled_cost_are_counted_once(self):
        self.db.execute("INSERT INTO seo_receipts VALUES(?,?,'serp',NULL,134000)", ("a"*64,str(self.day)))
        current = self.get(self.day, "cost")
        self.assertEqual(status(self.day,self.execute)["remaining_usd"],9.846)
        reply = self.response(current,0.006)
        record(reply,current["receipt"],day=self.day,execute=self.execute)
        self.assertEqual(status(self.day,self.execute)["actual_usd"],0.14)
        self.assertEqual(status(self.day,self.execute)["remaining_usd"],9.86)
        with self.assertRaises(ValueError):
            record(reply,current["receipt"],day=self.day,execute=self.execute)
        with self.assertRaises(RuntimeError):
            self.get(self.day, "cost")
        other = self.get(self.day, "price")
        with self.assertRaises(ValueError):
            record(self.response(other,0.006),other["receipt"],day=self.day,execute=self.execute)
        self.assertEqual(status(self.day,self.execute)["remaining_usd"],9.84)

    def test_unconfirmed_or_mismatched_charge_keeps_full_reservation(self):
        current = self.get(self.day,"cost","overview")
        error = self.response(current,0)
        error["tasks"][0]["status_code"] = 40101
        for reply in (error, {}, self.response(current,0.100001), self.response(current,0.0000001)):
            with self.assertRaises(ValueError):
                record(reply,current["receipt"],day=self.day,execute=self.execute)
        reply = self.response(current,0.012)
        with self.assertRaises(ValueError):
            record(reply,"b"*64,day=self.day,execute=self.execute)
        self.assertEqual(status(self.day,self.execute)["remaining_usd"],9.90)
        record(reply,current["receipt"],day=self.day,execute=self.execute)
        self.assertEqual(status(self.day,self.execute)["remaining_usd"],9.988)
        with self.assertRaises(RuntimeError):
            self.get(self.day,"extra","overview")

    def test_one_micro_over_the_cap_blocks_and_new_month_resets(self):
        self.db.execute("INSERT INTO seo_receipts VALUES(?,?,'serp',NULL,9980001)", ("b"*64,str(self.day)))
        with self.assertRaises(RuntimeError):
            self.get(self.day,"next")
        self.assertEqual(status(self.day,self.execute)["remaining_cents"],1)
        self.assertEqual(status(date(2027,2,1),self.execute)["remaining_usd"],10)

    def test_hold_exact_limit_duplicate_rollover(self):
        with self.assertRaises(RuntimeError):
            self.get(DAY,"budget")
        self.db.execute("INSERT INTO seo_spend VALUES('2027-01-01','earlier','hold',998)")
        self.get(self.day,"cost")
        with self.assertRaises(RuntimeError):
            self.get(self.day,"price")
        self.get(date(2027,2,1),"price")
        with self.assertRaises(RuntimeError):
            self.get(date(2027,2,1)," Price ")

    def test_daily_caps(self):
        for i in range(10):
            self.get(self.day,f"cost {i}")
        with self.assertRaises(RuntimeError):
            self.get(self.day,"extra")
        self.get(self.day,"cost","overview")
        with self.assertRaises(RuntimeError):
            self.get(self.day,"another","overview")
        with self.assertRaises(ValueError):
            self.get(DAY,"bad day","overview")
        with self.assertRaises(ValueError):
            self.get(self.day,"site:example.org")

    def test_no_reservation_without_store(self):
        with self.assertRaises(RuntimeError):
            reserve("serp",["cloud cost"], day=self.day, execute=lambda _:[])


class Queue(unittest.TestCase):
    def setUp(self):
        self.state = {}
        self.site = {"pages":{URL:{}}}
        self.stats = dict(impressions=100, clicks=0, ctr=0, position=12)
        self.gsc = dict(window=WINDOW, queries=[dict(url=URL,query="LLM cost per person",**self.stats)],
                        pages={URL:self.stats},devices=[])
        self.source = dict(query="vllm benchmark",volume=170,difficulty=8,results=RESULTS,
                           related=["How much does vLLM cost?", "unrelated weather"])
    def report(self, data=(), mapped=()):
        return plan(DAY,self.state,self.site,self.gsc,data,mapped)

    def test_distinct_page_and_discovery(self):
        out = self.report([self.source])
        self.assertEqual(out["new"][0]["url"], ORIGIN+"/blog/vllm-benchmark")
        self.assertIn("how much does vllm cost",self.state["terms"])
        self.assertNotIn("unrelated weather",self.state["terms"])
        self.assertEqual(self.report()["new"],out["new"])
        self.state["reviews"] = [dict(status="pending",query="vLLM BENCHMARK",url=out["new"][0]["url"])]
        self.assertFalse(self.report()["new"])

    def test_overlap_and_stale_evidence(self):
        mapped = [dict(query="AI inference costs",target_url=URL)]
        other = dict(self.source,query="AI inference costs")
        self.assertTrue(intent_overlap(RESULTS,[r+"/?ref=x" for r in RESULTS]))
        self.assertFalse(self.report([self.source,other],mapped)["new"])
        self.state["terms"]["vllm benchmark"]["searched"] = "2026-08-01"
        self.assertFalse(self.report([],mapped)["new"])
        self.assertFalse(self.report([dict(self.source, query="llm cost per person")],mapped)["new"])

    def test_unpaid_repeated_search_evidence(self):
        self.report([dict(query="inference cost",related=["vllm benchmark"])])
        self.state["terms"]["vllm benchmark"]["sightings"]=["2026-12-05"]
        report = self.report([dict(query="inference cost",related=["vllm benchmark"]),
                              dict(query="vllm benchmark",results=RESULTS)])
        self.assertIsNone(report["new"][0]["volume"])

    def test_dynamic_post_and_pending_window(self):
        self.assertEqual(self.report()["improvements"][0]["kind"], "refresh")
        self.state["reviews"] = [dict(status="live",pr=9,kind="refresh",query="LLM cost per person",
                                      url=URL,published="2026-11-13")]
        self.assertFalse(self.report()["improvements"])
        self.state["reviews"][0]["published"]="2026-11-12"
        out = self.report()
        self.assertEqual(out["rechecks"][0]["after"]["impressions"],100)
        self.gsc["window"] = ["2026-10-01","2026-10-28"]
        self.assertFalse(self.report()["improvements"])

    def test_calculator_priority_without_page_only_publication(self):
        calc = ORIGIN + "/margin-calculator"
        self.site["pages"][calc] = {}
        self.gsc["pages"][calc] = dict(self.stats, impressions=34)
        self.assertEqual(self.report()["watch"][0]["url"], calc)
        self.assertEqual(self.report()["improvements"][0]["url"], URL)
        self.gsc["queries"].append(dict(url=calc, query="LLM margin for heavy users",
                                        **self.gsc["pages"][calc]))
        self.assertEqual(self.report()["improvements"][0]["url"], calc)
        self.gsc["queries"][-1]["impressions"] = 29
        self.assertEqual(self.report()["improvements"][0]["url"], URL)
        self.gsc["queries"][-1]["impressions"] = 34
        self.gsc["holds"] = ["/margin-calculator"]
        self.assertEqual(self.report()["improvements"][0]["url"], URL)

    def test_calendar_release_and_query_conflicts(self):
        calc = ORIGIN + "/tools/ai-credits-pricing-calculator"
        self.site["pages"][calc] = {}
        self.gsc["queries"].append(dict(url=calc,query="AI credits pricing calculator",**self.stats))
        self.assertIn(calc, self.report()["holds"])
        self.gsc["window"] = ["2026-12-20","2027-01-16"]
        out = plan(date(2027,1,18),self.state,self.site,self.gsc,[],[])
        self.assertEqual(out["improvements"][0]["url"], calc)
        mapped = [dict(query="AI credits pricing calculator",target_url=URL)]
        out = plan(date(2027,1,18),self.state,self.site,self.gsc,[],mapped)
        self.assertNotIn(calc, [row["url"] for row in out["improvements"]])

    def test_mapped_long_tail_is_researched_without_creating_a_page(self):
        term = "LLM cost per successful customer support ticket"
        mapped = [dict(query=term,target_url=URL)]
        self.assertIn(term, self.report([],mapped)["check"])
        out = self.report([dict(self.source,query=term)],mapped)
        self.assertNotIn(term, out["check"])
        self.assertFalse(out["new"])

    def test_maps_survive_a_full_queue(self):
        import csv
        with (ROOT/MAP).open(encoding="utf-8") as source:
            mapped = list(csv.DictReader(source))
        from discover import key
        self.report([dict(query="LLM cost plan " + str(i)) for i in range(200)],mapped)
        for row in mapped:
            self.assertIn(key(row["query"]), self.state["terms"])
        self.assertLessEqual(len(self.state["terms"]),180)

    def test_real_peers_required_and_combined(self):
        self.gsc["devices"]=[dict(keys=[URL,"MOBILE"],**self.stats)]
        self.gsc["devices"].extend(dict(keys=[ORIGIN+f"/tool{i}","MOBILE"],**dict(self.stats,clicks=4,ctr=.04))
                                   for i in range(5))
        out = self.report()["improvements"]
        self.assertEqual(len(out),1)
        self.assertEqual(out[0]["combined_title"]["peer_count"],5)
        self.gsc["devices"][-1]["keys"][1]="DESKTOP"
        self.assertNotIn("combined_title",self.report()["improvements"][0])

    def test_chrome_no_join_and_coverage(self):
        self.gsc = browser(dict(date_window={"from":WINDOW[0],"through":WINDOW[1],"complete_dates_in_report":28},
            unfiltered_queries=["LLM hosting cost"],title_screen={"device_data":[dict(path="/blog/future-post",
            clicks=0,impressions=292,position=28)]}))
        out=self.report([], [dict(query="API cost",target_url=URL)])
        self.assertEqual([i["kind"] for i in out["improvements"]],["coverage"])
        self.assertEqual(self.gsc["queries"],[])

    def test_no_unverified_page_or_price_alias(self):
        self.site["pages"][ORIGIN+"/llm-pricing"]={}
        self.assertEqual(self.report([dict(self.source,query="llm pricing comparison"),
                                     dict(self.source,query="ai token calculator"),
                                     dict(self.source,volume=None)])["new"],[])


class Approval(unittest.TestCase):
    def setUp(self):
        self.item = {"pr":32,"branch":"seo/editor-test","sha":"abc","kind":"coverage"}
        self.pr = dict(number=32, head=dict(sha="abc",ref="seo/editor-test",repo=dict(full_name=REPO)),
                       base=dict(ref="main",repo=dict(full_name=REPO)),merged=True,draft=False,state="closed",
                       merged_by=dict(login="biserd"),merge_commit_sha="def")
    def test_only_owner_manually_merged_matching_revision(self):
        self.assertEqual(decision(self.item,self.pr),"merged")
        for patch in (dict(auto_merge=True),dict(draft=True),dict(merged_by=dict(login="bot")),
                      dict(head=dict(self.pr["head"],sha="new")),dict(number=1)):
            self.assertEqual(decision(self.item,dict(self.pr,**patch)),"blocked")
        self.assertEqual(decision(self.item,dict(self.pr,merged=False,state="open")),"pending")
        self.assertEqual(decision(self.item,dict(self.pr,merged=False)),"declined")

    def test_review_requires_trusted_build(self):
        check = dict(workflow="Daily SEO",name="check",bucket="pass")
        preview = dict(workflow="",name="Workers Builds: llm-margin",bucket="fail")
        self.assertTrue(review_checks([check,preview]))
        self.assertFalse(review_checks([preview]))
        self.assertFalse(review_checks([dict(check, workflow="Other")]))
        self.assertFalse(review_checks([check,dict(preview,name="lint")]))
        self.assertFalse(review_checks([dict(check,bucket="pending")]))

    def test_automatic_requires_registered_exact_head_base_and_two_green_checks(self):
        item = dict(self.item,automatic=True,status="pending",base="base")
        pr = dict(self.pr,merged=False,state="open",base=dict(self.pr["base"],sha="base"),
                  user=dict(login="biserd"))
        info = dict(headRefOid="abc",baseRefOid="base",mergeStateStatus="CLEAN",
                    isDraft=False,reviewDecision="")
        checks = [dict(name="check",workflow="Daily SEO",bucket="pass"),
                  dict(name="Workers Builds: llm-margin",workflow="",bucket="pass")]
        self.assertTrue(mergeable(item,pr,info,checks,"base"))
        for other in (self.item,dict(item,automatic=False),dict(item,status="declined"),dict(item,sha="new")):
            self.assertFalse(mergeable(other,pr,info,checks,"base"))
        for patch in (dict(headRefOid="new"),dict(baseRefOid="old"),dict(mergeStateStatus="DIRTY"),
                      dict(isDraft=True),dict(reviewDecision="CHANGES_REQUESTED")):
            self.assertFalse(mergeable(item,pr,dict(info,**patch),checks,"base"))
        for patch in (dict(user=dict(login="other")),dict(draft=True),dict(state="closed"),dict(auto_merge=True)):
            self.assertFalse(mergeable(item,dict(pr,**patch),info,checks,"base"))
        for bad in ([], checks[:1], checks[1:], [checks[0],dict(checks[1],bucket="pending")],
                    checks + [dict(name="lint",bucket="fail")]):
            self.assertFalse(mergeable(item,pr,info,bad,"base"))

    def test_slots_and_measurement_lock(self):
        item = dict(kind="title",url=URL,submitted=str(DAY),window=WINDOW)
        check_slot(item,[dict(item,kind="new",url="other")])
        with self.assertRaises(ValueError):
            check_slot(item,[dict(item,kind="coverage",url="other")])
        old = dict(item,submitted="2026-11-01",status="live",published=WINDOW[0])
        with self.assertRaises(ValueError):
            check_slot(item,[old])
        check_slot(item,[dict(old,published="2026-11-12")])

    def test_generated_files_must_match_and_pricing_is_protected(self):
        item = dict(kind="new",query="future post",url=URL,submitted=str(DAY),volume=10,difficulty=None)
        guide = GUIDES+"future-post.json"
        before = {MAP:"query,intent,monthly_volume,difficulty,target_url,status,current_position,last_checked\n",
                  SITEMAP:"<urlset>\n</urlset>\n"}
        after = {MAP:updated_map(before[MAP],item,str(DAY)),
                 SITEMAP:f"<urlset>\n  <url><loc>{URL}</loc></url>\n</urlset>\n",
                 guide:'{"query":"future post","date":"2026-12-12"}'}
        assert_content(item,list(after),before.get,after.get)
        for path in (MAP,SITEMAP):
            broken = {**after,path:after[path]+"unrelated"}
            with self.assertRaises(ValueError):
                assert_content(item,list(broken),before.get,broken.get)
        for route, filename in [("/pricing","Pricing.tsx"),("/compare","QuoteBuilder.tsx"),
                                ("/","Home.tsx"),("/account","AccountPage.tsx")]:
            with self.assertRaises(ValueError):
                assert_content(dict(item,kind="coverage",url=ORIGIN+route),
                               ["artifacts/tokencalc/src/pages/"+filename],before.get,after.get)

    def test_guide_update_preserves_slug_query_and_date(self):
        guide = GUIDES+"future-post.json"
        item = dict(kind="refresh",url=URL)
        article = '{"date":"2026-12-01","query":"topic","title":"example"}'
        before = {guide:article}
        assert_content(item,[guide],before.get,{guide:article.replace("example","new title")}.get)
        for other in (article.replace("01","02"),article.replace("topic","different")):
            with self.assertRaises(ValueError):
                assert_content(item,[guide],before.get,{guide:other}.get)
        with self.assertRaises(ValueError):
            assert_content(item,[GUIDES+"other.json"],before.get,before.get)

    def test_no_infrastructure_change(self):
        self.assertFalse(scope(["wrangler.jsonc"], self.item))
        self.assertTrue(scope(["artifacts/tokencalc/src/pages/Blog.tsx"],self.item))

    def test_coverage_cannot_rewrite_title(self):
        html = f'<title>Changed</title><link rel="canonical" href="{URL}"><meta name="description" content="d"><main><h1>Stay</h1>Worked example</main>'
        item = dict(self.item,url=URL,expected="Worked example")
        self.assertEqual(validate_page(item,html,None)["title"],["Changed"])
        with self.assertRaises(ValueError):
            validate_page(item,html,dict(title=["Before"],h1=["Stay"],main_sha256="before"))


if __name__ == "__main__":
    unittest.main()
