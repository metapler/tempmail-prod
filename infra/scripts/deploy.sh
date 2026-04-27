#!/usr/bin/env bash
set -e

cd /opt/temp-mail || exit 1

git pull
docker compose build
docker compose up -d
docker compose exec api npm run db:migrate
docker compose ps
