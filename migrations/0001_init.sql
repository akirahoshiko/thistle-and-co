-- Thistle & Co. assistant: core tables. One database serves many businesses (business_id on every row).

CREATE TABLE businesses (
  id              TEXT PRIMARY KEY,            -- e.g. 'thistle', 'linden'
  name            TEXT NOT NULL,
  lead_email      TEXT NOT NULL,               -- where hand-offs and booking requests go
  allowed_origins TEXT NOT NULL DEFAULT '[]',  -- JSON array of sites allowed to load the widget
  settings        TEXT NOT NULL DEFAULT '{}',  -- JSON: colour, greeting, suggested questions
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE faq_entries (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id TEXT NOT NULL REFERENCES businesses(id),
  topic       TEXT NOT NULL,                   -- shown as the source tag, e.g. 'Prices'
  question    TEXT NOT NULL,
  answer      TEXT NOT NULL,
  active      INTEGER NOT NULL DEFAULT 1,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_faq_business ON faq_entries(business_id, active);

CREATE TABLE conversations (
  id          TEXT PRIMARY KEY,                -- random id held by the visitor's browser
  business_id TEXT NOT NULL REFERENCES businesses(id),
  page        TEXT,
  started_at  TEXT NOT NULL DEFAULT (datetime('now')),
  last_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_conv_business ON conversations(business_id, last_at);

CREATE TABLE messages (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role            TEXT NOT NULL CHECK (role IN ('visitor', 'assistant')),
  content         TEXT NOT NULL,
  sources         TEXT NOT NULL DEFAULT '[]',  -- JSON array of faq_entries ids used
  answered        INTEGER,                     -- assistant rows: 1 answered, 0 passed to the team
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_msg_conv ON messages(conversation_id, id);

CREATE TABLE leads (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id     TEXT NOT NULL REFERENCES businesses(id),
  conversation_id TEXT REFERENCES conversations(id) ON DELETE SET NULL,
  kind            TEXT NOT NULL CHECK (kind IN ('handoff', 'booking')),
  name            TEXT NOT NULL,
  email           TEXT NOT NULL,
  summary         TEXT NOT NULL,
  details         TEXT NOT NULL DEFAULT '{}',  -- JSON: booking service, date, dog, size
  status          TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_leads_business ON leads(business_id, status, created_at);

CREATE TABLE unanswered (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id TEXT NOT NULL REFERENCES businesses(id),
  question    TEXT NOT NULL,
  times_asked INTEGER NOT NULL DEFAULT 1,
  last_asked  TEXT NOT NULL DEFAULT (datetime('now')),
  resolved    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_unanswered_business ON unanswered(business_id, resolved, last_asked);

-- Events for local n8n to pick up (the site never calls n8n directly).
CREATE TABLE outbox (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id TEXT NOT NULL,
  type        TEXT NOT NULL,                   -- 'lead.created', 'unanswered.created', ...
  payload     TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  sent_at     TEXT
);
CREATE INDEX idx_outbox_pending ON outbox(sent_at, id);

-- Daily message count per business, to stay inside the free AI quotas.
CREATE TABLE usage_daily (
  business_id TEXT NOT NULL,
  day         TEXT NOT NULL,
  messages    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (business_id, day)
);
