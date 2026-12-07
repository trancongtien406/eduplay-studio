#!/usr/bin/env bash
# Restore an encrypted backup into a side database and check a seeded row.
# Does not replace the live eduplay database.
# Usage: BACKUP_PASSPHRASE='...' bash scripts/pg-restore.sh /tmp/eduplay-backup.sql.enc
set -euo pipefail
IN=${1:?backup file}
: "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE}"
DOCKER=${DOCKER:-docker}
CONTAINER=${PG_CONTAINER:-$($DOCKER ps --format '{{.Names}}' | awk '/postgres/ { print; exit }')}
TARGET=${RESTORE_DB:-eduplay_restore}
if [ -z "$CONTAINER" ]; then
  echo "postgres container not found" >&2
  exit 1
fi
$DOCKER exec "$CONTAINER" psql -U eduplay -d postgres -v ON_ERROR_STOP=1 -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$TARGET' AND pid <> pg_backend_pid();" >/dev/null
$DOCKER exec "$CONTAINER" psql -U eduplay -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS \"$TARGET\";"
$DOCKER exec "$CONTAINER" psql -U eduplay -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"$TARGET\";"
openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_PASSPHRASE -in "$IN" \
  | $DOCKER exec -i "$CONTAINER" psql -U eduplay -d "$TARGET" -v ON_ERROR_STOP=1 >/dev/null
EMAIL=$($DOCKER exec "$CONTAINER" psql -U eduplay -d "$TARGET" -tAc "SELECT email FROM \"User\" WHERE email = 'giao.vien@eduplay.local'")
if [ "$EMAIL" != "giao.vien@eduplay.local" ]; then
  echo "restore check failed, got: $EMAIL" >&2
  exit 1
fi
echo "restore ok: $TARGET has $EMAIL"
