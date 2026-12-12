-- One consented request per normalized address. Never store calculator data.
CREATE TABLE inference_pilot_requests (
  email TEXT PRIMARY KEY NOT NULL,
  spend_band TEXT NOT NULL CHECK (spend_band IN ('below-1k','1k-5k','5k-20k','20k-plus')),
  source TEXT NOT NULL CHECK (source IN ('direct','prices','compare','tools','margin','report')),
  offer TEXT NOT NULL CHECK (offer = 'weekly-99-v1'),
  requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
