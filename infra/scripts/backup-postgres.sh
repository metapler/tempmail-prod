#!/usr/bin/env bash
set -e

mkdir -p /opt/temp-mail/backups

docker compose exec postgres pg_dump -U tempmail tempmail \
  > "/opt/temp-mail/backups/tempmail-$(date +%F-%H%M%S).sql"

echo "Backup created."
