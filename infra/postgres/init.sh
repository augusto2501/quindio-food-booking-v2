#!/bin/sh
# Primer arranque de PostgreSQL: crea los dos usuarios y la base.
#   - DATABASE_OWNER_ROLE: dueño del esquema; solo lo usan las migraciones.
#   - DATABASE_APP_ROLE:   el de la API; solo leer y escribir datos (lo
#     concede el proceso de migraciones). No puede crear, alterar ni borrar tablas.
set -eu

owner_password=$(cat /run/secrets/db_owner_password)
app_password=$(cat /run/secrets/db_app_password)

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
  -v owner="$DATABASE_OWNER_ROLE" -v app="$DATABASE_APP_ROLE" -v db="$POSTGRES_DB" \
  -v owner_password="$owner_password" -v app_password="$app_password" <<'SQL'
CREATE ROLE :"owner" LOGIN PASSWORD :'owner_password';
CREATE ROLE :"app" LOGIN PASSWORD :'app_password' NOSUPERUSER NOCREATEDB NOCREATEROLE;
ALTER DATABASE :"db" OWNER TO :"owner";
REVOKE ALL ON DATABASE :"db" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"db" TO :"app";
\connect :"db"
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
SQL
