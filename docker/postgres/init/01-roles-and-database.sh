#!/bin/sh
# Runs once, when the volume is created.
set -eu
: "${APP_OWNER_PASSWORD:?missing}" "${APP_RUNTIME_PASSWORD:?missing}" "${APP_AUTH_PASSWORD:?missing}"

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
  -v owner_password="$APP_OWNER_PASSWORD" \
  -v runtime_password="$APP_RUNTIME_PASSWORD" \
  -v auth_password="$APP_AUTH_PASSWORD" \
  -f /sql/roles.sql

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<'SQL'
-- The same of scripts/postgres.mjs, so texts sort equally with and without Docker.
CREATE DATABASE app OWNER app_owner ENCODING 'UTF8' LOCALE 'C' TEMPLATE template0;
REVOKE ALL ON DATABASE app FROM PUBLIC;
GRANT CONNECT ON DATABASE app TO app_runtime, app_auth;
SQL
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname app -f /sql/database.sql
