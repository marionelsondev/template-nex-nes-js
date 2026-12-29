-- The three roles of the database, for a new cluster. Used by docker compose, `pnpm db` and tests.
--   app_owner    owns the schema and runs migrations. The running API never has its password.
--   app_runtime  business code. Row level security applies to it; it cannot read credentials.
--   app_auth     authentication code. It cannot read business tables.
CREATE ROLE app_owner LOGIN PASSWORD :'owner_password'
  NOSUPERUSER NOBYPASSRLS CREATEDB NOCREATEROLE NOREPLICATION;
CREATE ROLE app_runtime LOGIN PASSWORD :'runtime_password'
  NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION;
CREATE ROLE app_auth LOGIN PASSWORD :'auth_password'
  NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION;

-- A query that hangs does not hold a connection forever.
ALTER ROLE app_runtime SET statement_timeout = '30s';
ALTER ROLE app_auth SET statement_timeout = '15s';
ALTER ROLE app_runtime SET idle_in_transaction_session_timeout = '30s';
ALTER ROLE app_auth SET idle_in_transaction_session_timeout = '15s';
