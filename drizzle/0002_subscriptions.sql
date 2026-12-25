CREATE TABLE subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  cycle TEXT NOT NULL,
  renewal_day INTEGER NOT NULL,
  renewal_month INTEGER,
  color TEXT NOT NULL,
  mark TEXT NOT NULL,
  is_starter INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
--> statement-breakpoint
DROP TABLE entry_details;
--> statement-breakpoint
DROP TABLE entries;
