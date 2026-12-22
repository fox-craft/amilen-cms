#!/usr/bin/env bash
# Backs up the database and all uploaded files.  Usage: ./scripts/backup.sh [target-dir]
# Keeps KEEP_DAYS days (default 14). Copy the result off this server as well.
set -euo pipefail
cd "$(dirname "$0")/.."

target="${1:-./backups}"
keep_days="${KEEP_DAYS:-14}"
stamp="$(date +%Y-%m-%d_%H%M%S)"
umask 077
mkdir -p "$target"
target="$(cd "$target" && pwd)"
work="$target/.partial-$stamp"
mkdir "$work"

cleanup() {
  docker compose unpause rustfs >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

docker compose exec -T db sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$work/database.dump"

# Pause storage for a moment so the copy is consistent.
db_image="$(docker inspect -f '{{.Config.Image}}' "$(docker compose ps -q db)")"
rustfs_id="$(docker compose ps -q rustfs)"
docker compose pause rustfs >/dev/null
docker run --rm --volumes-from "$rustfs_id:ro" --entrypoint tar "$db_image" -C /data -czf - . > "$work/media.tar.gz"
docker compose unpause rustfs >/dev/null

mv "$work" "$target/$stamp"
find "$target" -mindepth 1 -maxdepth 1 -type d -name '20??-??-??_*' -mtime "+$keep_days" -exec rm -rf {} +
echo "Backup written to $target/$stamp"
