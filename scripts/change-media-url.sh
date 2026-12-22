#!/usr/bin/env bash
# Strapi stores the full address of every image. Run this once if the CMS address changes.
# Usage: ./scripts/change-media-url.sh https://old.example.com https://new.example.com
set -euo pipefail
cd "$(dirname "$0")/.."
old="${1:?Usage: $0 <old-address> <new-address>}"; new="${2:?Usage: $0 <old-address> <new-address>}"
old="${old%/}/media/"; new="${new%/}/media/"

docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v old="$1" -v new="$2"' sh "$old" "$new" <<'SQL'
BEGIN;
UPDATE files SET url = replace(url, :'old', :'new'),
                 formats = replace(formats::text, :'old', :'new')::jsonb
 WHERE url LIKE :'old' || '%';
UPDATE components_blocks_rich_texts SET body = replace(body::text, :'old', :'new')::jsonb
 WHERE body::text LIKE '%' || :'old' || '%';
COMMIT;
SQL
docker compose restart strapi
echo "Done. Redeploy the website, or edit any CMS entry, to refresh its cached pages."
