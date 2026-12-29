#!/bin/sh
set -eu
dir=$(mktemp -d)
trap 'kill "${pid:-}" "${model:-}" 2>/dev/null || true; docker rm -f "${db:-}" >/dev/null 2>&1 || true; rm -rf "$dir"' EXIT
trap 'exit' INT TERM
git clone -q --no-checkout https://github.com/binaryisok/website_backend "$dir"
git -C "$dir" checkout -q "$(cat contracts/revision)"
cmp contracts/openapi.json "$dir/openapi.json"
for name in client server; do cmp "contracts/tutor/$name.json" "$dir/contracts/tutor/$name.json"; done
node tests/model.mjs &
model=$!
export LLM_URL=http://127.0.0.1:3198
export PDF_URL=http://127.0.0.1:3198
export PDF_AUTH_KEY=$(openssl rand -hex 32)
export PDF_HMAC_SECRET=$(openssl rand -hex 32)
export LLM_HMAC_SECRET=$(openssl rand -hex 32)
cd "$dir"
npm ci --silent
npm run build
export POSTGRES_PASSWORD=$(openssl rand -hex 24)
db=$(docker run -d --rm -e POSTGRES_PASSWORD -p 127.0.0.1::5432 postgres:18-alpine)
until docker exec "$db" pg_isready -h 127.0.0.1 -U postgres >/dev/null; do sleep 1; done
export DATABASE_URL="postgres://postgres:$POSTGRES_PASSWORD@$(docker port "$db" 5432/tcp)/postgres"
export JWT_SECRET=$(openssl rand -hex 32)
npm run migrate
PORT=3199 node dist/src/server.js &
pid=$!
wait "$pid"
