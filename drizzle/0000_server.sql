CREATE TABLE app_meta (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL,
  nonce TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE app_records (
  key TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  idx INTEGER NOT NULL,
  payload TEXT NOT NULL CHECK (json_valid(payload))
);
--> statement-breakpoint
CREATE INDEX records_kind_idx ON app_records(kind, idx);
--> statement-breakpoint
CREATE TABLE server_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  actor TEXT NOT NULL,
  operation TEXT NOT NULL,
  revision INTEGER NOT NULL
);
