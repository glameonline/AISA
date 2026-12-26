#!/usr/bin/env bash
# Runs on the server:  deploy/release.sh <image tag>
# Order: back up, migrate, start the new version, check it, go back to the old version if the check fails.
set -euo pipefail
cd "$(dirname "$0")/.."
new="${1:?Give the image tag to release}"; [[ "$new" =~ ^[A-Za-z0-9._-]{1,128}$ ]] || { echo "That tag is not valid."; exit 2; }
old="$(cat .release 2>/dev/null || true)"
run() { IMAGE_TAG="$1" docker compose "${@:2}"; }
healthy() { for _ in $(seq "${HEALTH_TRIES:-30}"); do curl -fsS -m 4 "${HEALTH_URL:-http://127.0.0.1:3000/api/health}" >/dev/null 2>&1 && return 0; sleep "${HEALTH_WAIT:-2}"; done; return 1; }
echo "Releasing $new (now running: ${old:-nothing})"
run "$new" pull app worker
if [ -n "$old" ]; then run "$old" run --rm worker node_modules/.bin/tsx scripts/backup.ts; else echo "First release: nothing to back up."; fi
run "$new" run --rm migrate
run "$new" up -d --no-build app worker
if healthy; then [ -n "$old" ] && echo "$old" > .release.previous; echo "$new" > .release; echo "Released $new."; exit 0; fi
echo "The new version did not become healthy."
if [ -n "$old" ]; then run "$old" up -d --no-build app worker; healthy && echo "Back on $old. The database keeps the new migrations, which must always work with the version before them." || echo "The old version is not healthy either. Follow docs/BACKUP_RECOVERY.md."; fi
exit 1
