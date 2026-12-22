#!/usr/bin/env bash
# Writes .env with fresh random secrets.  Usage: ./scripts/init-env.sh local|production
set -euo pipefail
cd "$(dirname "$0")/.."

mode="${1:-}"
case "$mode" in
  local)
    public_url="http://cms.amilen.test"
    website_url="http://localhost:3000"
    revalidate_url="http://host.docker.internal:3000/api/revalidate"
    project="amilen-cms-local"
    ;;
  production)
    public_url="${CMS_URL:-https://cms.amilenafrica.com}"
    website_url="${WEBSITE_URL:-https://www.amilenafrica.com}"
    revalidate_url="${website_url}/api/revalidate"
    project="amilen-cms"
    ;;
  *) echo "Usage: $0 local|production" >&2; exit 1 ;;
esac

if [[ -e .env ]]; then
  echo ".env already exists. Its secrets protect existing data, so it was left alone." >&2
  echo "Move it away first if you really want a new one." >&2
  exit 1
fi
command -v openssl >/dev/null || { echo "openssl is required" >&2; exit 1; }
secret() { openssl rand -hex "${1:-32}"; }

umask 077
{
  echo "# Created by scripts/init-env.sh ($mode) on $(date -u +%F). Keep a copy in your password manager."
  echo "COMPOSE_PROJECT_NAME=$project"
  if [[ "$mode" == local ]]; then
    echo "COMPOSE_PATH_SEPARATOR=:"
    echo "COMPOSE_FILE=compose.yaml:compose.local.yaml"
    echo "LOCAL_HTTP_PORT=80"
  fi
  cat <<EOF

PUBLIC_URL=$public_url
WEBSITE_URL=$website_url
WEBSITE_REVALIDATE_URL=$revalidate_url
REVALIDATE_SECRET=$(secret 24)
PREVIEW_SECRET=$(secret 24)

CMS_PORT=1337
RUSTFS_API_PORT=9010
RUSTFS_CONSOLE_PORT=9011

APP_KEYS=$(secret 24),$(secret 24)
API_TOKEN_SALT=$(secret 24)
ADMIN_JWT_SECRET=$(secret)
TRANSFER_TOKEN_SALT=$(secret 24)
JWT_SECRET=$(secret)
ENCRYPTION_KEY=$(secret)

POSTGRES_DB=strapi
POSTGRES_USER=strapi
POSTGRES_PASSWORD=$(secret 24)

S3_BUCKET=cms-media
RUSTFS_ACCESS_KEY=cms-$(secret 6)
RUSTFS_SECRET_KEY=$(secret 24)

MAX_UPLOAD_MB=50

# Email for reader sign-up confirmation. Leave SMTP_HOST empty to skip confirmation (local testing).
# Port 587 uses STARTTLS (SMTP_SECURE=false); port 465 needs SMTP_SECURE=true.
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USERNAME=
SMTP_PASSWORD=
SMTP_FROM="Amilen Africa <no-reply@amilenafrica.com>"
SMTP_REPLY_TO=
EOF
} > .env
echo "Wrote .env for $mode ($public_url)"
