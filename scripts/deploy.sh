#!/usr/bin/env bash
# Pull the latest code and restart the site. Run on the server, from the repo root.
#   ./scripts/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

# This script updates itself with `git pull`, and bash keeps reading the running script
# from a byte offset in the file — so the first run after deploy.sh itself changes would
# execute stale (or garbled) logic. Pull first, then re-exec the freshly pulled copy once.
if [ "${DEPLOY_REEXEC:-0}" != "1" ]; then
  echo "==> Pulling"
  # A file created by hand on the server silently blocks every future deploy the
  # moment the repo starts tracking a file of the same name: git refuses to
  # overwrite it, the pull aborts, and the site sits on old code while the
  # workflow keeps going red. Move the offenders aside and carry on rather than
  # leaving the box frozen — they are kept, not deleted.
  if ! pull_output="$(git pull --ff-only 2>&1)"; then
    printf '%s\n' "$pull_output"
    blockers="$(printf '%s\n' "$pull_output" |
      sed -n '/untracked working tree files would be overwritten/,/Please move or remove them/p' |
      sed -n 's/^\t//p')"
    [ -n "$blockers" ] || exit 1

    backup=".deploy-backup/$(date +%Y%m%d-%H%M%S)"
    echo "==> These exist on the server but are now tracked in git:"
    printf '      %s\n' $blockers
    echo "==> Moving them to $backup/ and retrying the pull"
    for f in $blockers; do
      mkdir -p "$backup/$(dirname "$f")"
      mv "$f" "$backup/$f"
    done
    git pull --ff-only
  fi
  # `git pull` with no argument follows the CURRENT branch's upstream. A server
  # checkout sitting on anything but main pulls happily, brings nothing new, and
  # every deploy after that rebuilds the same code and reports success.
  branch="$(git rev-parse --abbrev-ref HEAD)"
  echo "==> On branch $branch, at $(git rev-parse --short HEAD)"
  if [ "$branch" != "main" ]; then
    echo "::warning::The server checkout is on '$branch', not main. Releases merged to main will not appear here."
  fi
  DEPLOY_REEXEC=1 exec bash "$0" "$@"
fi

# The server runs Caddy on 80/443, so `web` must join Caddy's external network — that is
# only declared in docker-compose.caddy.yml. A bare `docker compose` picks docker-compose.yml
# and strands the container on a network Caddy cannot reach, which shows up as a 502.
# For the self-contained nginx stack instead:  COMPOSE_FILE=docker-compose.yml ./scripts/deploy.sh
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.caddy.yml}"
compose() { docker compose -f "$COMPOSE_FILE" "$@"; }

echo "==> Using $COMPOSE_FILE"

# A build that dies part-way never reaches the prune at the bottom, so every
# failed deploy leaves its layers behind and the next one has less room than the
# last. Clear dangling images first — it costs nothing and keeps the build cache.
echo "==> Reclaiming space"
docker image prune -f >/dev/null 2>&1 || true
avail_kb="$(df -Pk . | awk 'NR==2 {print $4}')"
echo "    $(( avail_kb / 1024 )) MB free on $(df -Ph . | awk 'NR==2 {print $6}')"
if [ "$avail_kb" -lt 2097152 ]; then
  # containerd does not fail cleanly when it runs out of room mid-export: it
  # reports a missing blob ("failed to commit: rename ... no such file or
  # directory"), which reads like corruption rather than a full disk.
  echo "!!  Under 2 GB free. A build needs more than that, and running out"
  echo "!!  mid-export looks like a containerd blob error, not a disk error."
  echo "!!  Reclaim space first:  docker system prune -af"
  exit 1
fi

# Stamp the image with what it was built from. Without this, "I merged it but I
# do not see it" has no answer short of an SSH session: a stale container and a
# cached browser look identical from outside. /api/health reports these back.
BUILD_SHA="$(git rev-parse --short HEAD)"
BUILD_TIME="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
export BUILD_SHA BUILD_TIME

echo "==> Building image from $BUILD_SHA"
compose build web

echo "==> Restarting"
compose up -d web

echo "==> Waiting for health"
for i in $(seq 1 30); do
  status=$(docker inspect -f '{{.State.Health.Status}}' swenlly-web 2>/dev/null || echo starting)
  [ "$status" = "healthy" ] && { echo "    healthy"; break; }
  [ "$i" = "30" ] && { echo "    NOT healthy — logs:"; compose logs --tail=50 web; exit 1; }
  sleep 2
done

# ── Did it actually reach anyone? ────────────────────────────────────────────
#
# A deploy that reports success while the site keeps serving the old build is
# the failure this script has no business allowing, and from outside it is
# invisible: the workflow is green, the merge is on main, and the page is months
# old. Two checks, because they fail for different reasons and the cure differs.
#
# `::error::` and `::warning::` are GitHub workflow commands. The runner turns
# them into annotations on the deploy run, so the reason is readable from the run
# itself rather than only from the log.

echo "==> Checking the container serves $BUILD_SHA"
in_container="$(docker exec swenlly-web node -e "
  fetch('http://127.0.0.1:3000/api/health')
    .then((r) => r.json())
    .then((j) => console.log((j.build && j.build.commit) || ''))
    .catch(() => console.log(''))
" 2>/dev/null | tr -d '\r')"

if [ "$in_container" != "$BUILD_SHA" ]; then
  # The running image is not what this commit should have produced: the pull
  # brought nothing, the build reused a stale image, or the container was never
  # replaced. Whatever the cause, the site is on older code — fail the deploy.
  echo "::error::The container reports build '$in_container' but this deploy built $BUILD_SHA. The site is serving older code."
  exit 1
fi
echo "    container: $in_container"

# What a visitor actually gets, which is a different question: the image can be
# perfect and still sit behind a CDN or a proxy serving its own older copy.
SITE_URL="$(sed -n 's/^SITE_URL=["'\'']*\([^"'\'']*\).*/\1/p' .env 2>/dev/null | head -1)"
SITE_URL="${SITE_URL:-https://swenlly.com}"

echo "==> Checking $SITE_URL serves it too"
in_public="$(curl -fsS --max-time 20 "$SITE_URL/api/health" 2>/dev/null |
  sed -n 's/.*"commit":"\([^"]*\)".*/\1/p')"

if [ -z "$in_public" ]; then
  echo "::warning::Could not reach $SITE_URL/api/health from the server, so what visitors get is unverified."
elif [ "$in_public" != "$BUILD_SHA" ]; then
  # Not a build problem: the check above already proved the image is right.
  echo "::error::$SITE_URL still serves build '$in_public' while the container serves $BUILD_SHA. Something in front of it is holding an older copy — check Caddy's upstream, and purge the CDN cache if there is one."
else
  echo "    public:    $in_public"
fi

docker image prune -f >/dev/null
echo "Deployed $BUILD_SHA."
