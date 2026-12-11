-- Fake-door test (docs/reports/fake-door.md): demand for the full land report. No payment.
-- No cookies, user IDs, IPs or user agents. parish_code is a public CAOP area code (DICOFRE, or
-- DICO for the concelho panel), not personal data. ts is ISO 8601 UTC.

-- One row per click on "Get the full land report".
CREATE TABLE clicks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('check', 'parish', 'concelho')),
  lang TEXT NOT NULL CHECK (lang IN ('en', 'pt')),
  price_eur INTEGER NOT NULL,
  parish_code TEXT
);

-- One row per email that asked to be told once when reports launch (consent ticked). A re-submit of
-- the same email only updates ts. Deleted on request, after launch, or after 12 months.
CREATE TABLE interest (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL CHECK (source IN ('check', 'parish', 'concelho')),
  lang TEXT NOT NULL CHECK (lang IN ('en', 'pt')),
  price_eur INTEGER NOT NULL,
  parish_code TEXT,
  consent_text_version TEXT NOT NULL
);

CREATE INDEX clicks_ts ON clicks (ts);
CREATE INDEX interest_ts ON interest (ts);
