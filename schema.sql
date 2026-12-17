CREATE TABLE IF NOT EXISTS offers (id TEXT PRIMARY KEY, owner TEXT NOT NULL, payload TEXT NOT NULL, published INTEGER NOT NULL, updated INTEGER NOT NULL);

ALTER TABLE offers ADD COLUMN review TEXT NOT NULL DEFAULT 'pending';
--> statement-breakpoint
ALTER TABLE offers ADD COLUMN feedback TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE offers ADD COLUMN decision_time INTEGER;
--> statement-breakpoint
ALTER TABLE offers ADD COLUMN reviewer TEXT;
--> statement-breakpoint
CREATE TABLE access_passes (id TEXT PRIMARY KEY, digest TEXT UNIQUE NOT NULL, kind TEXT NOT NULL, label TEXT NOT NULL, expires INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE INDEX offers_by_owner ON offers(owner,updated);
--> statement-breakpoint
CREATE INDEX offers_by_review ON offers(review,published,updated);
--> statement-breakpoint
CREATE TABLE route_limits (channel TEXT PRIMARY KEY, last_time INTEGER NOT NULL);
