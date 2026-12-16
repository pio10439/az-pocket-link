CREATE TABLE links (
  id         BIGSERIAL PRIMARY KEY,
  code       VARCHAR(16) NOT NULL UNIQUE,
  url        TEXT NOT NULL,
  clicks     BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX links_created_at_idx ON links (created_at DESC);
