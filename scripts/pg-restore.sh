#!/usr/bin/env bash
# Restore an encrypted backup into a side database and check a seeded row.
# Does not replace the live eduplay database.
# Usage: BACKUP_PASSPHRASE='...' bash scripts/pg-restore.sh /tmp/eduplay-backup.sql.enc
set -euo pipefail
IN=${1:?backup file}
: "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE}"
TARGET=${RESTORE_DB:-eduplay_restore}
DIR=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=pg-common.sh
. "$DIR/pg-common.sh"
pg_run psql -d "$(pg_db postgres)" -v ON_ERROR_STOP=1 -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$TARGET' AND pid <> pg_backend_pid();" >/dev/null
pg_run psql -d "$(pg_db postgres)" -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS \"$TARGET\";" >/dev/null
pg_run psql -d "$(pg_db postgres)" -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"$TARGET\";" >/dev/null
openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_PASSPHRASE -in "$IN" \
  | pg_run_stdin psql -d "$(pg_db "$TARGET")" -v ON_ERROR_STOP=1 >/dev/null
EMAIL=$(pg_run psql -d "$(pg_db "$TARGET")" -tAc "SELECT email FROM \"User\" WHERE email = 'giao.vien@eduplay.local'")
if [ "$EMAIL" != "giao.vien@eduplay.local" ]; then
  echo "restore check failed, got: $EMAIL" >&2
  exit 1
fi
echo "restore ok: $TARGET has $EMAIL (via $PG_SOURCE)"
