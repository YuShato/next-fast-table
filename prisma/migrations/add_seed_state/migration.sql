-- Create "SeedState" table
CREATE TABLE "SeedState" (
  id SERIAL PRIMARY KEY,
  key TEXT UNIQUE NOT NULL,
  loaded INTEGER NOT NULL,
  total INTEGER NOT NULL,
  done BOOLEAN NOT NULL DEFAULT false
);
