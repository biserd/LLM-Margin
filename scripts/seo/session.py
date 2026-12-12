"""Two-hour D1 lease and private dated run summaries."""
import json
import secrets

from ledger import d1
from release import today
from seo_site import WORK, read, write

LOCK = WORK/"lease.json"


def start():
    token = secrets.token_hex(16)
    rows = d1(f"""INSERT INTO seo_state VALUES ('lease', unixepoch()+7200,'{token}')
        ON CONFLICT(name) DO UPDATE SET revision=excluded.revision,payload=excluded.payload
        WHERE seo_state.revision < unixepoch() RETURNING revision""")
    if not rows:
        raise SystemExit("An SEO run already holds the production lease")
    write(LOCK,dict(token=token,day=today()))
    print("Acquired SEO lease")
    latest()


def latest():
    rows = d1("SELECT payload FROM seo_state WHERE name LIKE 'run-%' ORDER BY revision DESC LIMIT 1")
    print(rows[0]["payload"] if rows else "No prior D1 run")


def finish():
    lease = read(LOCK)
    token = lease["token"]
    if len(token) != 32 or not all(c in "0123456789abcdef" for c in token):
        raise ValueError("Invalid lease")
    log = read(WORK/"daily-log.json")
    if log.get("day") != lease["day"] or log["day"] != today():
        raise ValueError("Stale run log")
    data = json.dumps(log, ensure_ascii=True).replace("'","''")
    if len(data) > 18000:
        raise ValueError("Summarize the run before archiving")
    result = d1(f"""INSERT INTO seo_state SELECT 'run-{today()}-{token}',unixepoch(),'{data}'
      WHERE EXISTS(SELECT 1 FROM seo_state WHERE name='lease' AND payload='{token}')
      ON CONFLICT(name) DO NOTHING RETURNING revision""")
    if not result:
        raise SystemExit("Lease changed or run already recorded")
    d1(f"UPDATE seo_state SET revision=0 WHERE name='lease' AND payload='{token}'")
    print("Archived",today())


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("action",choices=["start","latest","finish"])
    args = parser.parse_args()
    {"start":start,"finish":finish,"latest":latest}[args.action]()
