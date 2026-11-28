-- SIMULATED demo repository file (synthetic).
CREATE TABLE catalog (
  id BIGINT PRIMARY KEY,
  name TEXT NOT NULL,
  price_eur NUMERIC(10, 2) NOT NULL
);

CREATE INDEX catalog_name_idx ON catalog (name);

