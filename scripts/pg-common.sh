#!/usr/bin/env bash
# Shared by pg-backup.sh / pg-restore.sh. Picks Docker or a native Postgres.
DOCKER=${DOCKER:-docker}
CONTAINER=${PG_CONTAINER:-}
if [ "${PG_NATIVE:-0}" != "1" ] && [ -z "$CONTAINER" ] && command -v "${DOCKER%% *}" >/dev/null 2>&1; then
  CONTAINER=$($DOCKER ps --format '{{.Names}}' 2>/dev/null | awk '/postgres/ { print; exit }') || true
fi
if [ -n "$CONTAINER" ] && [ "${PG_NATIVE:-0}" != "1" ]; then
  PG_SOURCE="container $CONTAINER"
  pg_db() { echo "$1"; }
  pg_run() { $DOCKER exec "$CONTAINER" "$1" -U eduplay "${@:2}"; }
  pg_run_stdin() { $DOCKER exec -i "$CONTAINER" "$1" -U eduplay "${@:2}"; }
else
  : "${DATABASE_URL:?No postgres container found; set DATABASE_URL for a native Postgres}"
  # Strip Prisma-only query parameters that libpq rejects.
  PG_BASE_URL=$(printf '%s' "$DATABASE_URL" | sed -E 's/\?.*$//')
  PG_SOURCE="native $(printf '%s' "$PG_BASE_URL" | sed -E 's#//[^@]*@#//#')"
  PG_BIN=${PG_BIN:-}
  if [ -z "$PG_BIN" ]; then
    PG_BIN=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)
  fi
  pg_db() { printf '%s' "$PG_BASE_URL" | sed -E "s#/[^/]*\$#/$1#"; }
  pg_run() { "${PG_BIN:+$PG_BIN/}$1" "${@:2}"; }
  pg_run_stdin() { pg_run "$@"; }
fi
