#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set=app_password="$DB_PASS" <<'SQL'
CREATE ROLE note_board LOGIN PASSWORD :'app_password';
GRANT USAGE, CREATE ON SCHEMA public TO note_board;
SET ROLE note_board;
\i /schema.sql
SQL
