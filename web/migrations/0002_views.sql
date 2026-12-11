-- Fake-door follow-ups (docs/reports/fake-door-followups.md): the denominator. One row per land check,
-- parish or concelho panel opened with the "Get the full land report" button in view, sent once per
-- panel per page view. Same columns, checks and privacy as clicks: no cookies, IDs, IPs or user agents.
CREATE TABLE views (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('check', 'parish', 'concelho')),
  lang TEXT NOT NULL CHECK (lang IN ('en', 'pt')),
  price_eur INTEGER NOT NULL,
  parish_code TEXT
);

CREATE INDEX views_ts ON views (ts);
