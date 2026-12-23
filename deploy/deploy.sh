#!/usr/bin/env bash
set -euo pipefail
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
umask 077
log() { printf '[%s] %s\n' "$(date -Is)" "$*"; }
trap 'log "Deployment error (exit $?) at line $LINENO" >&2' ERR
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
exec 9>.deploy.lock
flock -n 9 || exit 0
response=$(mktemp)
trap 'rm -f "$response"' EXIT
status=$(curl --silent --show-error --max-time 30 -o "$response" -w '%{http_code}' https://api.github.com/repos/humpedli/real-time-task-manager/releases/latest)
[[ "$status" != 404 ]] || exit 0
if [[ "$status" != 200 ]]; then log "GitHub API HTTP $status" >&2; exit 1; fi
version=$(jq -er '.tag_name' "$response")
[[ "$version" =~ ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]] || { log "Invalid release version: $version" >&2; exit 1; }
current=$(cat .deployed-version 2>/dev/null || true)
[[ "$version" != "$current" ]] || exit 0
log "Deploying $version (previous: ${current:-none})"
export VERSION="$version"
compose=(docker compose --env-file .env -f compose.production.yaml)
"${compose[@]}" pull web api
if ! "${compose[@]}" up -d --wait --wait-timeout 180; then
  echo 'Deployment failed. Inspect logs and database migration state before rollback.' >&2
  exit 1
fi
printf '%s\n' "$version" > .deployed-version.tmp
mv .deployed-version.tmp .deployed-version
log "Successfully deployed $version"
