-- Opt-in follow-up only. No usage file or analysis is submitted.
CREATE TABLE bill_review_requests (
  email TEXT PRIMARY KEY NOT NULL,
  spend_band TEXT NOT NULL CHECK (spend_band IN ('below-1k','1k-5k','5k-plus','unknown')),
  goal TEXT NOT NULL CHECK (goal IN ('charges','switch','margin')),
  source TEXT NOT NULL CHECK (source IN ('sample','file')),
  offer TEXT NOT NULL DEFAULT 'free-bill-review-v1',
  requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
