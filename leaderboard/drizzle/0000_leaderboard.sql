CREATE TABLE runs (
  token TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  submitted_at INTEGER,
  nickname TEXT,
  nickname_key TEXT,
  score INTEGER,
  wave INTEGER
);
--> statement-breakpoint
CREATE INDEX runs_created_at ON runs(created_at);
--> statement-breakpoint
CREATE INDEX runs_ranking ON runs(nickname_key, score DESC, wave DESC, submitted_at ASC);
