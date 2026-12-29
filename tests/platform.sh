#!/usr/bin/env bash
# Run from the frontend root on a disposable Docker host.
set -euo pipefail
export SRC_DIR
SRC_DIR=$(mktemp -d)
platform="$SRC_DIR/deploy/platform"
stack="$platform/stack"
export COMPOSE_PROJECT_NAME=jee-integration
if [[ -n $(docker ps -aq --filter "label=com.docker.compose.project=$COMPOSE_PROJECT_NAME") ]]; then
  echo "Use a clean Docker host for the platform journey." >&2
  exit 1
fi
cleanup() {
  if [[ -f "$stack/.env" ]]; then
    docker compose --project-directory "$stack" -f "$stack/docker-compose.yml" \
      -f "$stack/docker-compose.ephemeral.yml" down -v -t 5
  fi
  rm -rf "$SRC_DIR"
}
trap cleanup EXIT
git clone -q --no-checkout https://github.com/binaryisok/website_backend.git "$SRC_DIR/website_backend"
git -C "$SRC_DIR/website_backend" checkout -q "$(cat contracts/revision)"
# Use a disposable harness copy. The signed renderer needs the same
# generated HMAC key as the gateway, absent from its service in this pin.
git -C "$SRC_DIR/website_backend" archive HEAD deploy/platform | tar -x -C "$SRC_DIR"
cat >> "$stack/docker-compose.ephemeral.yml" <<'YAML'

  pdf_katex:
    environment:
      PDF_HMAC_SECRET: ${PDF_HMAC_SECRET:?}
YAML
ln -s "$PWD" "$SRC_DIR/website_frontend"
KEEP_STACK=1 "$platform/run.sh"
PLATFORM_URL=http://127.0.0.1:13000 npx playwright test e2e/worksheet.spec.ts
