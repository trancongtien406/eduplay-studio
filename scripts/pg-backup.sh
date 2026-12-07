#!/usr/bin/env bash
# Encrypted logical backup of the EduPlay Postgres database.
# Usage: BACKUP_PASSPHRASE='...' bash scripts/pg-backup.sh [output-file]
# Uses the Docker Compose postgres container when one is running; otherwise (or with PG_NATIVE=1)
# runs the local pg_dump against DATABASE_URL. The client major must be >= the server major.
set -euo pipefail
OUT=${1:-/tmp/eduplay-backup.sql.enc}
: "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE}"
DIR=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=pg-common.sh
. "$DIR/pg-common.sh"
pg_run pg_dump --no-owner --clean --if-exists -d "$(pg_db eduplay)" \
  | openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_PASSPHRASE -out "$OUT"
echo "encrypted backup $OUT ($(wc -c < "$OUT") bytes) from $PG_SOURCE"
