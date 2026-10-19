#!/usr/bin/env bash
# Deploy committed HEAD of `visual-overhaul` to https://numera.hppth.com (ssh host `hp`).
# Usage: bash scripts/deploy-hp.sh [--force]     (--force redeploys even if sha is already live)
# Never touches the working tree: builds from a detached temp worktree of the committed branch HEAD.
# Server layout: /var/www/numera/releases/<utc-ts>-<sha7>/{server,public,version.txt}
#                /var/www/numera/current -> releases/...   pm2 app "numera" on 127.0.0.1:7911
set -euo pipefail

BRANCH="${BRANCH:-visual-overhaul}"
HOST="${DEPLOY_HOST:-hp}"
BASE=/var/www/numera
PORT=7911
URL=https://numera.hppth.com
KEEP=3
FORCE=0; [[ "${1:-}" == "--force" ]] && FORCE=1

REPO="$(git -C "$(dirname "$0")/.." rev-parse --show-toplevel)"
SHA="$(git -C "$REPO" rev-parse "$BRANCH")"
SHORT="${SHA:0:7}"
log() { echo "[deploy $(date +%H:%M:%S)] $*"; }

LIVE="$(ssh "$HOST" "cat $BASE/current/version.txt 2>/dev/null || true")"
if [[ "$LIVE" == "$SHA" && $FORCE -eq 0 ]]; then
  log "HEAD $SHORT of $BRANCH already deployed; nothing to do (use --force to redeploy)."
  exit 0
fi

WT="$(mktemp -d /tmp/numera-deploy-XXXXXX)"
cleanup() { git -C "$REPO" worktree remove --force "$WT" >/dev/null 2>&1 || rm -rf "$WT"; git -C "$REPO" worktree prune || true; }
trap cleanup EXIT
log "Exporting $BRANCH@$SHORT to $WT"
git -C "$REPO" worktree add --detach "$WT" "$SHA" >/dev/null
cd "$WT"
if [[ -d "$REPO/node_modules" ]] && cmp -s "$REPO/package-lock.json" package-lock.json; then
  ln -s "$REPO/node_modules" node_modules
else
  log "package-lock differs from working tree; running npm ci"
  npm ci --no-audit --no-fund
fi

log "Typecheck (tsc --noEmit)"
npx tsc --noEmit || { log "TYPECHECK FAILED - aborting, nothing deployed"; exit 1; }

# Deploy-only build tweak (in the temp export, never committed): the repo's vite config targets
# Vercel; on hp we run Nitro's standalone node server instead.
sed -i 's/preset: "vercel"/preset: "node-server"/' vite.config.ts
grep -q 'preset: "node-server"' vite.config.ts || { log "Could not switch nitro preset - aborting"; exit 1; }
log "Build (vite build)"
npx vite build > build.log 2>&1 || { tail -30 build.log; log "BUILD FAILED - aborting, nothing deployed"; exit 1; }
[[ -f .output/server/index.mjs ]] || { log "No .output/server/index.mjs - aborting"; exit 1; }
for d in .output/server .output/server/_libs; do
  cp node_modules/@electric-sql/pglite/dist/{pglite.data,pglite.wasm,initdb.wasm} "$d/"
done
# SSR and client builds can hash the global stylesheet differently; make every stylesheet the
# server HTML links to actually exist (alias of the client build's styles-*.css).
CLIENT_CSS="$(ls .output/public/assets/styles-*.css 2>/dev/null | head -1)"
for ref in $(grep -raoh 'styles-[A-Za-z0-9_-]*\.css' .output/server | sort -u); do
  [[ -f ".output/public/assets/$ref" || -z "$CLIENT_CSS" ]] || { cp "$CLIENT_CSS" ".output/public/assets/$ref"; log "aliased $ref -> $(basename "$CLIENT_CSS")"; }
done
echo "$SHA" > .output/version.txt
echo "$SHA" > .output/public/version.txt

REL="$(date -u +%Y%m%dT%H%M%SZ)-$SHORT"
log "Uploading release $REL"
tar -C .output -czf - . | ssh "$HOST" "mkdir -p $BASE/releases/$REL && tar -xzf - -C $BASE/releases/$REL"

log "Activating release + smoke test"
ssh "$HOST" BASE="$BASE" REL="$REL" PORT="$PORT" URL="$URL" SHA="$SHA" KEEP="$KEEP" 'bash -s' <<'REMOTE'
set -euo pipefail
cd "$BASE"
PREV="$(readlink current 2>/dev/null || true)"
ln -sfn "releases/$REL" current.tmp && mv -Tf current.tmp current
start_app() {
  if pm2 describe numera >/dev/null 2>&1; then
    PORT=$PORT HOST=127.0.0.1 NODE_ENV=production pm2 restart numera --update-env >/dev/null
  else
    cd "$BASE/current"
    PORT=$PORT HOST=127.0.0.1 NODE_ENV=production pm2 start "$BASE/current/server/index.mjs" --name numera --cwd "$BASE/current" >/dev/null
    cd "$BASE"
  fi
}
smoke() {
  for i in $(seq 1 20); do
    code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/" || true)
    [[ "$code" == 200 ]] && break; sleep 1
  done
  [[ "$code" == 200 ]] || { echo "local check got $code"; return 1; }
  [[ "$(cat "$BASE/current/version.txt")" == "$SHA" ]] || { echo "version mismatch"; return 1; }
  code=$(curl -s -o /dev/null -w '%{http_code}' "$URL/" ) ; [[ "$code" == 200 ]] || { echo "public check got $code"; return 1; }
  asset=$(curl -s "$URL/" | grep -aoE '/assets/[^"]+\.js' | head -1)
  [[ -n "$asset" ]] && code=$(curl -s -o /dev/null -w '%{http_code}' "$URL$asset") && [[ "$code" == 200 ]] || { echo "asset check failed ($asset $code)"; return 1; }
  echo "smoke OK ($asset)"
}
start_app
if ! smoke; then
  echo "SMOKE TEST FAILED - rolling back to ${PREV:-<none>}"
  if [[ -n "$PREV" ]]; then ln -sfn "$PREV" current.tmp && mv -Tf current.tmp current; start_app; else rm -f current; pm2 delete numera >/dev/null 2>&1 || true; fi
  rm -rf "releases/$REL"
  exit 1
fi
pm2 save >/dev/null 2>&1 || true
ls -1dt releases/*/ | tail -n +$((KEEP+1)) | xargs -r rm -rf
echo "active: $(readlink current)"
REMOTE
log "Deployed $BRANCH@$SHA to $URL"
