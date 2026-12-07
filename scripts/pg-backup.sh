#!/usr/bin/env bash
# Encrypted logical backup of the EduPlay Postgres database.
# Usage: BACKUP_PASSPHRASE='...' bash scripts/pg-backup.sh [output-file]
set -euo pipefail
OUT=${1:-/tmp/eduplay-backup.sql.enc}
: "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE}"
DOCKER=${DOCKER:-docker}
CONTAINER=${PG_CONTAINER:-$($DOCKER ps --format '{{.Names}}' | awk '/postgres/ { print; exit }')}
if [ -z "$CONTAINER" ]; then
  echo "postgres container not found" >&2
  exit 1
fi
$DOCKER exec "$CONTAINER" pg_dump -U eduplay -d eduplay --no-owner --clean --if-exists \
  | openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_PASSPHRASE -out "$OUT"
echo "encrypted backup $OUT ($(wc -c < "$OUT") bytes) from $CONTAINER"
