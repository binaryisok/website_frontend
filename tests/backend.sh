#!/bin/sh
set -eu
export API_BUILD=$(mktemp -d)
export COMPOSE_PROJECT_NAME="study_e2e_$$"
export COMPOSE_FILE="$PWD/deploy/compose.yml"
cleanup() {
  kill "${model:-}" 2>/dev/null || true
  docker compose down --volumes --timeout 2
  rm -rf "$API_BUILD"
}
trap cleanup EXIT
trap 'exit' INT TERM
git clone -q --no-checkout https://github.com/binaryisok/website_backend "$API_BUILD"
git -C "$API_BUILD" checkout -q "$(cat contracts/revision)"
cmp contracts/openapi.json "$API_BUILD/openapi.json"
for name in client server; do cmp "contracts/tutor/$name.json" "$API_BUILD/contracts/tutor/$name.json"; done
(cd "$API_BUILD" && npm ci --silent && npm run build)
node tests/model.mjs &
model=$!
export PDF_AUTH_KEY=$(openssl rand -hex 32)
export PDF_HMAC_SECRET=$(openssl rand -hex 32)
export LLM_HMAC_SECRET=$(openssl rand -hex 32)
export POSTGRES_PASSWORD=$(openssl rand -hex 24)
export JWT_SECRET=$(openssl rand -hex 32)
docker compose up -d --wait db
export DATABASE_URL="postgres://postgres:$POSTGRES_PASSWORD@$(docker compose port db 5432)/postgres"
mkdir -p .next/standalone/.next/static
docker compose up -d --wait || { docker compose logs --tail 20 api web; exit 1; }
wait "$model"
