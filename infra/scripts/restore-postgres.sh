#!/usr/bin/env bash
set -e

BACKUP_FILE="$1"
if [ -z "$BACKUP_FILE" ]; then
  echo "Usage: $0 <backup-file.sql>"
  exit 1
fi

docker compose exec -T postgres psql -U tempmail tempmail < "$BACKUP_FILE"
echo "Restore complete."
