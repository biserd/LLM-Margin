-- One private receipt per provider task. History imported before reservations
-- started has a NULL request, so it is counted without a corresponding hold.
CREATE TABLE seo_receipts (
  task_hash TEXT PRIMARY KEY NOT NULL CHECK(length(task_hash) = 64),
  day TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('serp', 'overview')),
  request TEXT,
  micros INTEGER NOT NULL CHECK(typeof(micros) = 'integer' AND micros >= 0),
  UNIQUE(day, request),
  FOREIGN KEY(day, request) REFERENCES seo_spend(day, request)
);

-- Keep reservations for duplicate and daily limits. Only a matched receipt
-- replaces the reserved amount in the monthly calculation.
CREATE VIEW seo_budget AS
  SELECT day, kind, 'charged' AS status, micros FROM seo_receipts
  UNION ALL
  SELECT s.day, s.kind, CASE WHEN s.kind = 'hold' THEN 'held' ELSE 'reserved' END,
         s.cents * 10000
  FROM seo_spend AS s
  WHERE NOT EXISTS (
    SELECT 1 FROM seo_receipts AS r WHERE r.day = s.day AND r.request = s.request
  );
