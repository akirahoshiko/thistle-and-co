-- Per-visitor message counts in 10-minute windows (visitor key is a salted hash, never the raw IP).
CREATE TABLE rate_limits (
  key        TEXT NOT NULL,
  window     INTEGER NOT NULL,
  count      INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window)
);
