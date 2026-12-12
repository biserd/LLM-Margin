-- Only the local SEO operator uses these tables, through Wrangler. No public API.
CREATE TABLE IF NOT EXISTS seo_spend (
  day TEXT NOT NULL,
  request TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('serp','overview','hold')),
  cents INTEGER NOT NULL CHECK(cents BETWEEN 1 AND 1000),
  PRIMARY KEY(day, request)
);
-- Older runs include unknown charges. This is a hold, never a reported expense.
INSERT OR IGNORE INTO seo_spend VALUES ('2026-12-01','pre-ledger','hold',1000);
CREATE TABLE IF NOT EXISTS seo_state (
  name TEXT PRIMARY KEY,
  revision INTEGER NOT NULL,
  payload TEXT NOT NULL
);
INSERT OR IGNORE INTO seo_state VALUES ('editor',0,'{}');
