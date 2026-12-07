#!/bin/sh
set -eu
cd /app
i=0
until pnpm --filter @eduplay/db exec prisma migrate deploy; do
  i=$((i + 1))
  if [ "$i" -gt 30 ]; then
    echo "database did not become reachable"
    exit 1
  fi
  echo "waiting for database ($i)"
  sleep 2
done
if [ "${SEED:-false}" = "true" ]; then
  node apps/api/dist/seed.js
fi
exec node apps/api/dist/main.js
