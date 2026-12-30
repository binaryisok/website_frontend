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
# Playwright drops webServer stdout, so report a contract mismatch on stderr.
for file in openapi.json contracts/tutor/client.json contracts/tutor/server.json; do
  cmp "contracts/${file#contracts/}" "$API_BUILD/$file" >&2 || {
    echo "tests/backend.sh: contracts/${file#contracts/} differs from website_backend $(cat contracts/revision):$file; sync contracts/ and contracts/revision together" >&2
    exit 1
  }
done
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
