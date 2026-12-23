CREATE TABLE IF NOT EXISTS payment_proofs (
  no TEXT PRIMARY KEY,
  image TEXT NOT NULL,
  uploaded_by TEXT NOT NULL,
  uploaded_at INTEGER NOT NULL
);
