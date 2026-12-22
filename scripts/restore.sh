#!/usr/bin/env bash
# Replaces the current database and uploaded files with a backup.
# Usage: ./scripts/restore.sh backups/2026-12-22_020000
set -euo pipefail
cd "$(dirname "$0")/.."

source_dir="${1:?Usage: $0 <backup-directory>}"
[[ -s "$source_dir/database.dump" && -s "$source_dir/media.tar.gz" ]] || {
  echo "No complete backup found in $source_dir" >&2; exit 1; }

if [[ "${FORCE:-}" != yes ]]; then
  read -r -p "This overwrites ALL current CMS content and images. Type 'restore' to continue: " answer
  [[ "$answer" == restore ]] || { echo "Cancelled."; exit 1; }
fi

# Storage may be damaged, so only the database has to be healthy at this point.
docker compose stop strapi rustfs
docker compose up -d --wait db
docker compose up --no-start rustfs
docker compose exec -T db sh -c 'dropdb --if-exists --force -U "$POSTGRES_USER" --maintenance-db=postgres "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" --maintenance-db=postgres "$POSTGRES_DB" && pg_restore --exit-on-error --no-owner -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "$source_dir/database.dump"

db_image="$(docker inspect -f '{{.Config.Image}}' "$(docker compose ps -q db)")"
rustfs_id="$(docker compose ps -aq rustfs)"
docker run --rm -i --volumes-from "$rustfs_id" --entrypoint sh "$db_image" -c \
  'find /data -mindepth 1 -delete && tar -C /data -xzpf -' < "$source_dir/media.tar.gz"

docker compose up -d --wait
echo "Restore finished."
